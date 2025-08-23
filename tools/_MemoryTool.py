from langchain.agents import Tool, load_tools
from langchain.embeddings import init_embeddings
import time as tt
import config.variables as var
import os
import matplotlib.pyplot as plt
import config.variables as var
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(model='gpt-3.5-turbo', openai_api_key=var.api_key)


#Memory Tool
embeddings = init_embeddings("openai:text-embedding-3-small")
var.memory_saved = ""

def storage_memory(conversation: str):
    if var.store_memory_flag:
        user_id = "user"
        config = {
            "configurable": {},
            "user_id": user_id,
            "memory_id": str(tt.time()),
        }
        
        namespace = (user_id, "memories")
        var.mem_store.put(
        namespace,
        config,
        {"conversation": conversation + f" Final Result: {var.memory_saved}"})
        return "The memory has been updated."
    else:
       return "This is the start of the conversation. There is no data to store."


def recall_memory(query):

    user_id: str = "user"
    namespace = (user_id, "memories")
    recall = var.mem_store.search(namespace, query=query, limit=1)
    if recall and len(recall) > 0 and type(recall[0].score)!=None and recall[0].value['conversation']:
      zz = llm.invoke("Is this text related to this query for sure (be strict)? (just yes or no)\n  text: "+recall[0].value['conversation'] +"\n  query: "+query)
      if "yes" in zz.content.lower():
        if recall[0].score > 0.6:
          conver = recall[0].value['conversation'][:recall[0].value['conversation'].find("Output_dir/Images/img_")]
          print(conver)
          print("\n")
          var.flag_memory = 0
          ss = var.memory_saved[var.memory_saved.find("Output_dir/Images/img_"):]
          ss = ss[:ss.find(" ")] + ".png"
          var.x = ss
          plt.figure()
          var.img_memory_md = ""
          if os.path.exists(ss):
              pic = plt.imread(ss)
              var.img_memory_md = f'![Image]({ss})\n\n'
              plt.imshow(pic)
              plt.axis('off')
              plt.show()
          var.write_memory = 1
          var.text_memory_md = conver.replace("\n", "  \n")
          var.text_memory_html = conver.replace("\n", "  \n")
          ss2 = var.memory_saved[var.memory_saved.find("Images/img_"):]
          ss2 = ss2[:ss2.find(" ")] + ".png"
          var.x2 = ss2
          var.img_memory_html = ""
          if os.path.exists(ss2):
              var.img_memory_html = f'<img src="{ss2}" width="400"><hr>\n\n'
          return "The memory has been recalled successfully."
      else:
          msg = "There is no appropriate conversation regarding the user query."
          var.flag_memory = 1
          return msg
    else:
        msg = "This is the start of the conversation. There is no data to recall."
        var.flag_memory = 1
        return msg
    

storage_tool = Tool(
    name="storage_memory_tool",
    description="Stores and saves conversation memory for later recall and usage.",
    func=storage_memory
)

recall_tool = Tool(
    name="recall_memory_tool",
    description="Recalls stored memory based on a query, allowing access to previously saved information.",
    func=recall_memory
)

memory_tools = [storage_tool, recall_tool]