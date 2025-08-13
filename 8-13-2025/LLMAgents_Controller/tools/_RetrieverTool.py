from typing import Generator, Annotated, Any, Literal, Optional, Type, TypeVar
from typing import Union, Annotated, Any, Sequence, TypeVar, cast
from langchain_core.documents import Document
from dataclasses import dataclass, field, fields
from langchain_core.messages import AnyMessage
from langgraph.graph import add_messages
from langchain.chat_models import init_chat_model
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.runnables import RunnableConfig, ensure_config
from langchain_core.embeddings import Embeddings
import uuid
from contextlib import contextmanager
from langchain_core.vectorstores import VectorStoreRetriever
import os
from langgraph.graph import StateGraph
from pydantic import BaseModel
from langchain_core.prompts import PromptTemplate, ChatPromptTemplate
from datetime import datetime, timezone
from langchain_core.messages import BaseMessage
import asyncio
from langchain.agents import Tool
import config.variables as var

#Retriever Tool
"""Default prompts."""

RESPONSE_SYSTEM_PROMPT = """You are a helpful AI assistant. Just show the exact retrieved documents.

{retrieved_docs}

System time: {system_time}"""
QUERY_SYSTEM_PROMPT = """Generate search queries to retrieve documents that may help answer the user's question. Previously, you made the following queries:

<previous_queries/>
{queries}
</previous_queries>

System time: {system_time}"""

"""State management for the retrieval graph.

This module defines the state structures and reduction functions used in the
retrieval graph. It includes definitions for document indexing, retrieval,
and conversation management.

Classes:
    IndexState: Represents the state for document indexing operations.
    RetrievalState: Represents the state for document retrieval operations.
    ConversationState: Represents the state of the ongoing conversation.

Functions:
    reduce_docs: Processes and reduces document inputs into a sequence of Documents.
    reduce_retriever: Updates the retriever in the state.
    reduce_messages: Manages the addition of new messages to the conversation state.
    reduce_retrieved_docs: Handles the updating of retrieved documents in the state.

The module also includes type definitions and utility functions to support
these state management operations.
"""

############################  Doc Indexing State  #############################


def reduce_docs(
    existing: Optional[Sequence[Document]],
    new: Union[
        Sequence[Document],
        Sequence[dict[str, Any]],
        Sequence[str],
        str,
        Literal["delete"],
    ],
) -> Sequence[Document]:
    """Reduce and process documents based on the input type.

    This function handles various input types and converts them into a sequence of Document objects.
    It can delete existing documents, create new ones from strings or dictionaries, or return the existing documents.

    Args:
        existing (Optional[Sequence[Document]]): The existing docs in the state, if any.
        new (Union[Sequence[Document], Sequence[dict[str, Any]], Sequence[str], str, Literal["delete"]]):
            The new input to process. Can be a sequence of Documents, dictionaries, strings, a single string,
            or the literal "delete".
    """
    if new == "delete":
        return []
    if isinstance(new, str):
        return [Document(page_content=new, metadata={"id": str(uuid.uuid4())})]
    if isinstance(new, list):
        coerced = []
        for item in new:
            if isinstance(item, str):
                coerced.append(
                    Document(page_content=item, metadata={"id": str(uuid.uuid4())})
                )
            elif isinstance(item, dict):
                coerced.append(Document(**item))
            else:
                coerced.append(item)
        return coerced
    return existing or []


# The index state defines the simple IO for the single-node index graph
@dataclass(kw_only=True)
class IndexState:
    """Represents the state for document indexing and retrieval.

    This class defines the structure of the index state, which includes
    the documents to be indexed and the retriever used for searching
    these documents.
    """

    docs: Annotated[Sequence[Document], reduce_docs]
    """A list of documents that the agent can index."""

#############################  Agent State  ###################################


# Optional, the InputState is a restricted version of the State that is used to
# define a narrower interface to the outside world vs. what is maintained
# internally.
@dataclass(kw_only=True)
class InputState:
    """Represents the input state for the agent.

    This class defines the structure of the input state, which includes
    the messages exchanged between the user and the agent. It serves as
    a restricted version of the full State, providing a narrower interface
    to the outside world compared to what is maintained internally.
    """

    messages: Annotated[Sequence[AnyMessage], add_messages]
    """Messages track the primary execution state of the agent.

    Typically accumulates a pattern of Human/AI/Human/AI messages; if
    you were to combine this template with a tool-calling ReAct agent pattern,
    it may look like this:

    1. HumanMessage - user input
    2. AIMessage with .tool_calls - agent picking tool(s) to use to collect
         information
    3. ToolMessage(s) - the responses (or errors) from the executed tools

        (... repeat steps 2 and 3 as needed ...)
    4. AIMessage without .tool_calls - agent responding in unstructured
        format to the user.

    5. HumanMessage - user responds with the next conversational turn.

        (... repeat steps 2-5 as needed ... )

    Merges two lists of messages, updating existing messages by ID.

    By default, this ensures the state is "append-only", unless the
    new message has the same ID as an existing message.

    Returns:
        A new list of messages with the messages from `right` merged into `left`.
        If a message in `right` has the same ID as a message in `left`, the
        message from `right` will replace the message from `left`."""


# This is the primary state of your agent, where you can store any information


def add_queries(existing: Sequence[str], new: Sequence[str]) -> Sequence[str]:
    """Combine existing queries with new queries.

    Args:
        existing (Sequence[str]): The current list of queries in the state.
        new (Sequence[str]): The new queries to be added.

    Returns:
        Sequence[str]: A new list containing all queries from both input sequences.
    """
    return list(existing) + list(new)


@dataclass(kw_only=True)
class State_Ret(InputState):
    """The state of your graph / agent."""

    queries: Annotated[list[str], add_queries] = field(default_factory=list)
    """A list of search queries that the agent has generated."""

    retrieved_docs: list[Document] = field(default_factory=list)
    """Populated by the retriever. This is a list of documents that the agent can reference."""

    # Feel free to add additional attributes to your state as needed.
    # Common examples include retrieved documents, extracted entities, API connections, etc.

"""Utility functions for the retrieval graph.

This module contains utility functions for handling messages, documents,
and other common operations in project.

Functions:
    get_message_text: Extract text content from various message formats.
    format_docs: Convert documents to an xml-formatted string.
"""

def get_message_text(msg: AnyMessage) -> str:
    """Get the text content of a message.

    This function extracts the text content from various message formats.

    Args:
        msg (AnyMessage): The message object to extract text from.

    Returns:
        str: The extracted text content of the message.

    Examples:
        >>> from langchain_core.messages import HumanMessage
        >>> get_message_text(HumanMessage(content="Hello"))
        'Hello'
        >>> get_message_text(HumanMessage(content={"text": "World"}))
        'World'
        >>> get_message_text(HumanMessage(content=[{"text": "Hello"}, " ", {"text": "World"}]))
        'Hello World'
    """
    content = msg.content
    if isinstance(content, str):
        return content
    elif isinstance(content, dict):
        return content.get("text", "")
    else:
        txts = [c if isinstance(c, str) else (c.get("text") or "") for c in content]
        return "".join(txts).strip()


def _format_doc(doc: Document) -> str:
    """Format a single document as XML.

    Args:
        doc (Document): The document to format.

    Returns:
        str: The formatted document as an XML string.
    """
    metadata = doc.metadata or {}
    meta = "".join(f" {k}={v!r}" for k, v in metadata.items())
    if meta:
        meta = f" {meta}"

    return f"<document{meta}>\n{doc.page_content}\n</document>"


def format_docs(docs: Optional[list[Document]]) -> str:
    """Format a list of documents as XML.

    This function takes a list of Document objects and formats them into a single XML string.

    Args:
        docs (Optional[list[Document]]): A list of Document objects to format, or None.

    Returns:
        str: A string containing the formatted documents in XML format.

    Examples:
        >>> docs = [Document(page_content="Hello"), Document(page_content="World")]
        >>> print(format_docs(docs))
        <documents>
        <document>
        Hello
        </document>
        <document>
        World
        </document>
        </documents>

        >>> print(format_docs(None))
        <documents></documents>
    """
    if not docs:
        return "<documents></documents>"
    formatted = "\n".join(_format_doc(doc) for doc in docs)
    return f"""<documents>
{formatted}
</documents>"""


def load_chat_model(fully_specified_name: str) -> BaseChatModel:
    """Load a chat model from a fully specified name.

    Args:
        fully_specified_name (str): String in the format 'provider/model'.
    """
    if "/" in fully_specified_name:
        provider, model = fully_specified_name.split("/", maxsplit=1)
    else:
        provider = ""
        model = fully_specified_name
    return init_chat_model(model, model_provider=provider)

"""Define the configurable parameters for the agent."""

# If you’re still using these in docstrings/prompts, ensure they’re imported or defined
# (e.g., RESPONSE_SYSTEM_PROMPT, QUERY_SYSTEM_PROMPT)
try:
    RESPONSE_SYSTEM_PROMPT
except NameError:
    RESPONSE_SYSTEM_PROMPT = "You are a helpful AI assistant. Answer the user's questions."

try:
    QUERY_SYSTEM_PROMPT
except NameError:
    QUERY_SYSTEM_PROMPT = "Generate search queries to retrieve documents for the user's question."


@dataclass(kw_only=True)
class IndexConfiguration:
    """
    Configuration class for indexing and retrieval operations.

    This class defines the parameters needed for configuring the indexing and
    retrieval processes, including user identification, embedding model selection,
    and the specific vector store to use (defaulting to a local Chroma store).
    """

    # user_id: str = field(metadata={"description": "Unique identifier for the user."})
    user_id: str = "user"

    embedding_model: Annotated[
        str,
        {"__template_metadata__": {"kind": "embeddings"}},
    ] = field(
        default="openai/text-embedding-3-small",
        metadata={
            "description": (
                "Name of the embedding model to use. Must be a valid embedding model name."
            )
        },
    )

    retriever_provider: Annotated[
        Literal["chroma", "elastic", "elastic-local", "pinecone", "mongodb"],
        {"__template_metadata__": {"kind": "retriever"}},
    ] = field(
        default="chroma",
        metadata={
            "description": (
                "The vector store provider to use for retrieval. "
                "Options include 'chroma' (local), 'elastic', 'pinecone', 'mongodb', etc."
            )
        },
    )

    search_kwargs: dict[str, Any] = field(
        default_factory=dict,
        metadata={
            "description": (
                "Additional keyword arguments to pass to the search function of the retriever."
            )
        },
    )

    @classmethod
    def from_runnable_config_ret(
        cls , config: Optional[RunnableConfig] = None
    ):
        """
        Create an IndexConfiguration instance from a RunnableConfig object.

        Args:
            cls (Type[T]): The class itself.
            config (Optional[RunnableConfig]): The configuration object to use.

        Returns:
            T: An instance of IndexConfiguration with the specified configuration.
        """
        config = ensure_config(config)
        configurable = config.get("configurable") or {}
        _fields = {f.name for f in fields(cls) if f.init}
        return cls(**{k: v for k, v in configurable.items() if k in _fields})


T = TypeVar("T", bound=IndexConfiguration)


@dataclass(kw_only=True)
class Configuration_ret(IndexConfiguration):
    """The configuration for the agent."""

    response_system_prompt: str = field(
        default=RESPONSE_SYSTEM_PROMPT,
        metadata={"description": "The system prompt used for generating responses."},
    )

    response_model: Annotated[str, {"__template_metadata__": {"kind": "llm"}}] = field(
        default="gpt-3.5-turbo",
        metadata={
            "description": (
                "The language model used for generating responses. "
                "Should be in the form: provider/model-name."
            )
        },
    )

    query_system_prompt: str = field(
        default=QUERY_SYSTEM_PROMPT,
        metadata={
            "description": "The system prompt used for processing and refining queries."
        },
    )

    query_model: Annotated[str, {"__template_metadata__": {"kind": "llm"}}] = field(
        default="gpt-3.5-turbo",
        metadata={
            "description": (
                "The language model used for processing and refining queries. "
                "Should be in the form: provider/model-name."
            )
        },
    )


"""Manage the configuration of various retrievers.

This module provides functionality to create and manage retrievers for different
vector store backends: Elasticsearch, Pinecone, MongoDB, or a local Chroma store.

The retrievers support filtering results by user_id to ensure data isolation between users.
"""

# Import your IndexConfiguration (or Configuration) from wherever it’s defined
# e.g.:
# from .configuration import IndexConfiguration
# but here we'll assume it's in scope:
# from configuration import IndexConfiguration


def make_text_encoder(model: str) -> Embeddings:
    """Connect to the configured text encoder."""
    provider, model = model.split("/", maxsplit=1)
    match provider:
        case "openai":
            # If you have a custom 'langchain_openai' that wraps OpenAIEmbeddings, use that import.
            # Otherwise, from standard LangChain:
            #   from langchain.embeddings import OpenAIEmbeddings
            from langchain_openai import OpenAIEmbeddings

            return OpenAIEmbeddings(model=model)

        case "cohere":
            # If you have a custom 'langchain_cohere' that wraps CohereEmbeddings, use that import.
            # Otherwise, from standard LangChain:
            #   from langchain.embeddings import CohereEmbeddings
            from langchain_cohere import CohereEmbeddings

            return CohereEmbeddings(model=model)  # type: ignore

        case _:
            raise ValueError(f"Unsupported embedding provider: {provider}")


@contextmanager
def make_chroma_retriever(
    configuration_ret: IndexConfiguration, embedding_model: Embeddings
) -> Generator[VectorStoreRetriever, None, None]:
    """
    Configure a local Chroma store retriever.

    Stores embeddings locally and does not require external credentials
    (besides OpenAI key for embedding_model if you're using openai).
    """
    from langchain.vectorstores import Chroma

    # We'll use user_id as the Chroma collection name so each user has a separate collection.
    user_id = configuration_ret.user_id or "user"

    # Create or load a local Chroma store in 'chroma_db' directory.
    # If the directory doesn't exist, it will be created automatically.
    chroma = Chroma(
        collection_name=user_id,
        embedding_function=embedding_model,
        persist_directory="chroma_db",
    )

    search_kwargs = configuration_ret.search_kwargs
    yield chroma.as_retriever(search_kwargs=search_kwargs)


@contextmanager
def make_elastic_retriever(
    configuration_ret: IndexConfiguration, embedding_model: Embeddings
) -> Generator[VectorStoreRetriever, None, None]:
    """Configure this agent to connect to a specific Elasticsearch index."""
    from langchain.vectorstores import ElasticVectorSearch

    # If you're using elastic-local, you might need these credentials:
    if configuration_ret.retriever_provider == "elastic-local":
        connection_options = {
            "es_username": os.environ["ELASTICSEARCH_USER"],
            "es_password": os.environ["ELASTICSEARCH_PASSWORD"],
        }
    else:
        # If you have an Elastic API key, set it:
        # e.g. os.environ["ELASTICSEARCH_API_KEY"] = "xxx"
        # This code expects "es_api_key" from the environment (or remove if not needed).
        if "ELASTICSEARCH_API_KEY" not in os.environ:
            raise ValueError("Please set ELASTICSEARCH_API_KEY in your environment.")
        connection_options = {"es_api_key": os.environ["ELASTICSEARCH_API_KEY"]}

    if "ELASTICSEARCH_URL" not in os.environ:
        raise ValueError("Please set ELASTICSEARCH_URL in your environment.")

    vstore = ElasticVectorSearch(
        embedding=embedding_model,
        elasticsearch_url=os.environ["ELASTICSEARCH_URL"],
        index_name="langchain_index",
        **connection_options,
    )

    search_kwargs = configuration_ret.search_kwargs
    search_filter = search_kwargs.setdefault("filter", [])
    search_filter.append({"term": {"metadata.user_id": configuration_ret.user_id}})

    yield vstore.as_retriever(search_kwargs=search_kwargs)


@contextmanager
def make_pinecone_retriever(
    configuration_ret: IndexConfiguration, embedding_model: Embeddings
) -> Generator[VectorStoreRetriever, None, None]:
    """Configure this agent to connect to a specific Pinecone index."""
    from langchain.vectorstores import Pinecone

    if "PINECONE_INDEX_NAME" not in os.environ:
        raise ValueError("Please set PINECONE_INDEX_NAME in your environment.")
    index_name = os.environ["PINECONE_INDEX_NAME"]

    # 'search_kwargs' can be used to pass 'filter' or 'top_k' or similar
    search_kwargs = configuration_ret.search_kwargs
    # Example: filtering by user_id if your Pinecone data has a 'user_id' field in metadata
    search_filter = search_kwargs.setdefault("filter", {})
    search_filter["user_id"] = configuration_ret.user_id

    # Create or load from an existing Pinecone index
    vstore = Pinecone.from_existing_index(
        index_name=index_name,
        embedding=embedding_model,
    )

    yield vstore.as_retriever(search_kwargs=search_kwargs)


@contextmanager
def make_mongodb_retriever(
    configuration_ret: IndexConfiguration, embedding_model: Embeddings
) -> Generator[VectorStoreRetriever, None, None]:
    """Configure this agent to connect to a specific MongoDB Atlas index & namespace."""
    from langchain_mongodb.vectorstores import MongoDBAtlasVectorSearch

    if "MONGODB_URI" not in os.environ:
        raise ValueError("Please set MONGODB_URI in your environment.")

    vstore = MongoDBAtlasVectorSearch.from_connection_string(
        os.environ["MONGODB_URI"],
        namespace="langgraph_retrieval_agent.default",
        embedding=embedding_model,
    )

    search_kwargs = configuration_ret.search_kwargs
    pre_filter = search_kwargs.setdefault("pre_filter", {})
    pre_filter["user_id"] = {"$eq": configuration_ret.user_id}

    yield vstore.as_retriever(search_kwargs=search_kwargs)


@contextmanager
def make_retriever(
    config: RunnableConfig,
) -> Generator[VectorStoreRetriever, None, None]:
    """
    Create a retriever for the agent, based on the current configuration.

    Depending on 'retriever_provider' in your config, returns:
      - Chroma (local)
      - Elasticsearch
      - Pinecone
      - MongoDB
    """
    # Pull user config
    configuration_ret = IndexConfiguration.from_runnable_config_ret(config)
    embedding_model = make_text_encoder(configuration_ret.embedding_model)
    user_id = configuration_ret.user_id
    if not user_id:
        raise ValueError("Please provide a valid user_id in the configuration.")

    match configuration_ret.retriever_provider:
        case "chroma":
            with make_chroma_retriever(configuration_ret, embedding_model) as retriever:
                yield retriever

        case "elastic" | "elastic-local":
            with make_elastic_retriever(configuration_ret, embedding_model) as retriever:
                yield retriever

        case "pinecone":
            with make_pinecone_retriever(configuration_ret, embedding_model) as retriever:
                yield retriever

        case "mongodb":
            with make_mongodb_retriever(configuration_ret, embedding_model) as retriever:
                yield retriever

        case _:
            raise ValueError(
                "Unrecognized retriever_provider in configuration. "
                "Expected one of: chroma, elastic, pinecone, mongodb\n"
                f"Got: {configuration_ret.retriever_provider}"
            )


"""This "graph" simply exposes an endpoint for a user to upload docs to be indexed."""

def ensure_docs_have_user_id(
    docs: Sequence[Document], config: RunnableConfig
) -> list[Document]:
    """Ensure that all documents have a user_id in their metadata.

        docs (Sequence[Document]): A sequence of Document objects to process.
        config (RunnableConfig): A configuration object containing the user_id.

    Returns:
        list[Document]: A new list of Document objects with updated metadata.
    """
    user_id = config["configurable"]["user_id"]
    return [
        Document(
            page_content=doc.page_content, metadata={**doc.metadata, "user_id": user_id}
        )
        for doc in docs
    ]


async def index_docs(
    state: IndexState, *, config: Optional[RunnableConfig] = None
) -> dict[str, str]:
    """Asynchronously index documents in the given state using the configured retriever.

    This function takes the documents from the state, ensures they have a user ID,
    adds them to the retriever's index, and then signals for the documents to be
    deleted from the state.

    Args:
        state (IndexState): The current state containing documents and retriever.
        config (Optional[RunnableConfig]): Configuration for the indexing process.r
    """
    if not config:
        raise ValueError("Configuration required to run index_docs.")
    with make_retriever(config) as retriever:
        stamped_docs = ensure_docs_have_user_id(state.docs, config)

        await retriever.aadd_documents(stamped_docs)
    return {"docs": "delete"}


# Define a new graph


builder = StateGraph(IndexState, config_schema=IndexConfiguration)
builder.add_node(index_docs)
builder.add_edge("__start__", "index_docs")
# Finally, we compile it!
# This compiles it into a graph you can invoke and deploy.
index_graph_ret = builder.compile()
index_graph_ret.name = "IndexGraph"

# index_graph_img_data = index_graph_ret.get_graph().draw_mermaid_png()
# index_graph_img = mpimg.imread(io.BytesIO(index_graph_img_data))
# plt.figure(figsize=(6, 5))
# plt.imshow(index_graph_img)
# plt.axis('off')
# plt.title("Graph", fontsize=14, fontweight='bold')
# plt.show()

"""Main entrypoint for the conversational retrieval graph.

This module defines the core structure and functionality of the conversational
retrieval graph. It includes the main graph definition, state management,
and key functions for processing user inputs, generating queries, retrieving
relevant documents, and formulating responses.
"""

# Define the function that calls the model


class SearchQuery(BaseModel):
    """Search the indexed documents for a query."""

    query: str


async def generate_query(
    state: State_Ret, *, config: RunnableConfig
) -> dict[str, list[str]]:
    """Generate a search query based on the current state and configuration.

    This function analyzes the messages in the state and generates an appropriate
    search query. For the first message, it uses the user's input directly.
    For subsequent messages, it uses a language model to generate a refined query.

    Args:
        state (State): The current state containing messages and other information.
        config (RunnableConfig | None, optional): Configuration for the query generation process.

    Returns:
        dict[str, list[str]]: A dictionary with a 'queries' key containing a list of generated queries.

    Behavior:
        - If there's only one message (first user input), it uses that as the query.
        - For subsequent messages, it uses a language model to generate a refined query.
        - The function uses the configuration to set up the prompt and model for query generation.
    """
    messages = state.messages
    if len(messages) == 1:
        # It's the first user question. We will use the input directly to search.
        human_input = get_message_text(messages[-1])
        return {"queries": [human_input]}
    else:
        configuration_ret = Configuration_ret.from_runnable_config_ret(config)
        # Feel free to customize the prompt, model, and other logic!
        prompt = ChatPromptTemplate.from_messages(
            [
                ("system", configuration_ret.query_system_prompt),
                ("placeholder", "{messages}"),
            ]
        )
        model = load_chat_model(configuration_ret.query_model).with_structured_output(
            SearchQuery
        )

        message_value = await prompt.ainvoke(
            {
                "messages": state.messages,
                "queries": "\n- ".join(state.queries),
                "system_time": datetime.now(tz=timezone.utc).isoformat(),
            },
            config,
        )
        generated = cast(SearchQuery, await model.ainvoke(message_value, config))
        return {
            "queries": [generated.query],
        }


async def retrieve(
    state: State_Ret, *, config: RunnableConfig
) -> dict[str, list[Document]]:
    """Retrieve documents based on the latest query in the state.

    This function takes the current state and configuration, uses the latest query
    from the state to retrieve relevant documents using the retriever, and returns
    the retrieved documents.

    Args:
        state (State): The current state containing queries and the retriever.
        config (RunnableConfig | None, optional): Configuration for the retrieval process.

    Returns:
        dict[str, list[Document]]: A dictionary with a single key "retrieved_docs"
        containing a list of retrieved Document objects.
    """
    with make_retriever(config) as retriever:
        response = await retriever.ainvoke(state.queries[-1], config)
        return {"retrieved_docs": response}


async def respond(
    state: State_Ret, *, config: RunnableConfig
) -> dict[str, list[BaseMessage]]:
    """Call the LLM powering our "agent"."""
    configuration_ret = Configuration_ret.from_runnable_config_ret(config)
    # Feel free to customize the prompt, model, and other logic!
    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", configuration_ret.response_system_prompt),
            ("placeholder", "{messages}"),
        ]
    )
    model = load_chat_model(configuration_ret.response_model)

    retrieved_docs = format_docs(state.retrieved_docs)
    message_value = await prompt.ainvoke(
        {
            "messages": state.messages,
            "retrieved_docs": retrieved_docs,
            "system_time": datetime.now(tz=timezone.utc).isoformat(),
        },
        config,
    )
    response = await model.ainvoke(message_value, config)
    # We return a list, because this will get added to the existing list
    return {"messages": [response]}


# Define a new graph (It's just a pipe)


builder = StateGraph(State_Ret, input=InputState, config_schema=Configuration_ret)

builder.add_node(generate_query)
builder.add_node(retrieve)
builder.add_node(respond)
builder.add_edge("__start__", "generate_query")
builder.add_edge("generate_query", "retrieve")
builder.add_edge("retrieve", "respond")

# Finally, we compile it!
# This compiles it into a graph you can invoke and deploy.
graph_ret = builder.compile(
    interrupt_before=[],  # if you want to update the state before calling the tools
    interrupt_after=[],
)
graph_ret.name = "RetrievalGraph"

# graph_img_data = graph_ret.get_graph().draw_mermaid_png()
# graph_img = mpimg.imread(io.BytesIO(graph_img_data))
# plt.figure(figsize=(6, 5))
# plt.imshow(graph_img)
# plt.axis('off')
# plt.title("Graph", fontsize=14, fontweight='bold')
# plt.show()


from langchain.document_loaders import PyPDFLoader

from dotenv import load_dotenv
load_dotenv()

os.environ["OPENAI_API_KEY"] = var.api_key


async def Retriever_tool_local(input):

    query = input
    # a1 = input.find(".pdf") + 4
    # a2 = input[:a1].rfind(" ") + 1
    # doc = input[a2:a1]

    # loader = PyPDFLoader(doc)

    loader = PyPDFLoader(var.file_path)

    pdf_docs = loader.load()  # returns a list of Document objects
    string = "*newpage*"
    for i, con in enumerate(pdf_docs):
      string += con.page_content

      if i == len(pdf_docs):
        string += "\n*newpage*"

    simple_doc = string
    user_id = "user11"
    other_user_id = "user22"
    query = query

    config = RunnableConfig(
        configurable={"user_id": user_id, "retriever_provider": "chroma"}
    )

    result = await index_graph_ret.ainvoke({"docs": simple_doc}, config)

    res = await graph_ret.ainvoke(
            {"messages": [("user", query)]},
            config,
        )

    response = str(res["messages"][-1].content)
    # print(response)

    return response


def retriever_tool_sync(input_str: str) -> str:
    return asyncio.run(Retriever_tool_local(input_str))

retriever_tool = Tool(
    name="retriever_tool",
    # description="find proper information from a pdf file And show the information as a result.",
    description = """
      description = You are the Retriever Agent, responsible for fetching information from external knowledge databases such as PDFs or URLs.

      **Guidelines**:

      1. Only call `retriever_tool` when you need external data from a PDF or URL.
      2. **Action Input** must include both:
        - The **specific** question or topic you need to retrieve from that file
        - The **exact** filename or URL (e.g., `a2.pdf` or `https://example.com/page`)
        (for example, `"Detailed explanation about Bode plots from a2.pdf"`).
      3. **Observation** is the raw content returned by `retriever_tool`. Include it exactly as given.
      4. **Final Answer** Query that must pass to the planner Include the query, system info, etc.""",
    # description = f"""
    # You are the retriever agent, and you should retrieve information from external knowledge database.
    # The database can be in URL or PDF. You have access to the following tools:

    # retriever_tool

    # Use the following guidelines:

    # - call retriever_tool if you are given an external knowledge database to retrieve information from.

    # hint:

    # Action Input: The exact input of agent must pass to the retriever_tool.
    # Observation: Just the result of the retriever_tool.
    # Final Answer: The retrieved information from file
    # """,
    func=retriever_tool_sync
      )

retriever_tools = [retriever_tool]