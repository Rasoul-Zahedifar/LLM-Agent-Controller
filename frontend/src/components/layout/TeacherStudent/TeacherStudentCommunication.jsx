// frontend/src/components/layout/TeacherStudent/TeacherStudentCommunication.jsx
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import fetchInstance from '../../../api/fetchInstance';
import downloadWithAuth from '../../../api/downloadWithAuth';
import { STORAGE_KEYS } from '../../../constants/storage.constants';
import UserAvatarCircle from '../../common/UserAvatarCircle';
import './style/TeacherStudentCommunication.css';

const SECTION_MARKER_START = '[[TC2_SECTION:';
const SECTION_MARKER_END = ']]';
const RESPONSES_MARKER_START = '[[TC2_RESPONSES:';
const RESPONSES_MARKER_END = ']]';
const DEFAULT_SECTION_TITLE = 'General';
const FLASH_TOAST_DURATION_MS = 4200;

const DEFAULT_RESPONSES_ENABLED_TYPES = new Set(['assignment', 'quiz', 'exam', 'lesson']);

const COMPONENT_TYPE_LABELS = {
  lesson: 'Lesson',
  assignment: 'Assignment',
  quiz: 'Quiz',
  exam: 'Exam',
  video: 'Video',
  pdf: 'PDF',
};

const parseJson = (value, fallback) => {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

const getCurrentUsername = () => {
  const profile = parseJson(localStorage.getItem(STORAGE_KEYS.USER_PROFILE), null);
  return profile?.username || localStorage.getItem('username') || 'unknown-user';
};

const normalizeSectionTitle = (value) => {
  const cleaned = String(value || '').replace(/\s+/g, ' ').trim();
  return cleaned || DEFAULT_SECTION_TITLE;
};

const defaultResponsesEnabledForType = (itemType) => DEFAULT_RESPONSES_ENABLED_TYPES.has(String(itemType || '').toLowerCase());

const decodeDescriptionWithSection = (rawDescription) => {
  const text = String(rawDescription || '');
  if (!text.startsWith(SECTION_MARKER_START)) {
    return { sectionTitle: DEFAULT_SECTION_TITLE, description: text, responsesEnabled: null };
  }

  const markerEndIndex = text.indexOf(SECTION_MARKER_END);
  if (markerEndIndex <= SECTION_MARKER_START.length) {
    return { sectionTitle: DEFAULT_SECTION_TITLE, description: text, responsesEnabled: null };
  }

  const sectionRaw = text.slice(SECTION_MARKER_START.length, markerEndIndex);
  let body = text.slice(markerEndIndex + SECTION_MARKER_END.length);
  let responsesEnabled = null;

  if (body.startsWith(RESPONSES_MARKER_START)) {
    const responsesEndIndex = body.indexOf(RESPONSES_MARKER_END);
    if (responsesEndIndex > RESPONSES_MARKER_START.length) {
      const rawFlag = body.slice(RESPONSES_MARKER_START.length, responsesEndIndex).trim().toLowerCase();
      responsesEnabled = !['0', 'false', 'no', 'off'].includes(rawFlag);
      body = body.slice(responsesEndIndex + RESPONSES_MARKER_END.length);
    }
  }

  body = body.replace(/^\r?\n/, '');
  return {
    sectionTitle: normalizeSectionTitle(sectionRaw),
    description: body,
    responsesEnabled,
  };
};

const normalizeJoinedCourses = (payload) => {
  if (!Array.isArray(payload)) return [];
  return payload
    .map((item) => ({
      id: Number(item?.id || 0),
      name: String(item?.name || '').trim(),
      description: String(item?.description || '').trim(),
      slug: String(item?.course_slug || '').trim(),
      creatorUsername: String(item?.creator_username || '').trim(),
      membersCount: Number(item?.members_count || 0),
      isPinned: Boolean(item?.is_pinned),
      createdAt: item?.created_at || '',
    }))
    .filter((item) => item.id > 0 && item.slug);
};

const normalizeSection = (section) => ({
  id: Number(section?.id || 0),
  courseId: Number(section?.course_id || 0),
  title: normalizeSectionTitle(section?.title),
  displayOrder: Number(section?.display_order || 0),
  createdBy: String(section?.created_by || ''),
  componentCount: Number(section?.component_count || 0),
});

const normalizeComponent = (component) => {
  const decoded = decodeDescriptionWithSection(component?.description);
  const itemType = String(component?.item_type || 'lesson');
  const files = Array.isArray(component?.files)
    ? component.files.map((file) => ({
      id: Number(file?.id || 0),
      fileName: String(file?.file_name || 'material'),
      fileDownloadPath: String(file?.file_download_path || ''),
      fileSize: Number(file?.file_size || 0),
      createdAt: file?.created_at || '',
    }))
    : [];
  const fallbackFiles = files.length ? files : (
    component?.has_file && component?.file_download_path
      ? [{
        id: 0,
        fileName: String(component?.file_name || 'material'),
        fileDownloadPath: String(component?.file_download_path || ''),
        fileSize: 0,
        createdAt: component?.updated_at || component?.created_at || '',
      }]
      : []
  );
  const firstFile = fallbackFiles[0] || null;
  return {
    id: Number(component?.id || 0),
    courseId: Number(component?.course_id || 0),
    sectionTitle: decoded.sectionTitle,
    itemType,
    title: String(component?.title || ''),
    description: String(decoded.description || ''),
    responsesEnabled: typeof component?.responses_enabled === 'boolean'
      ? component.responses_enabled
      : (decoded.responsesEnabled ?? defaultResponsesEnabledForType(itemType)),
    resourceUrl: String(component?.resource_url || ''),
    dueAt: component?.due_at || '',
    hasFile: Boolean(fallbackFiles.length),
    fileName: String(firstFile?.fileName || ''),
    fileDownloadPath: String(firstFile?.fileDownloadPath || ''),
    files: fallbackFiles,
    createdBy: String(component?.created_by || ''),
    displayOrder: Number(component?.display_order || 0),
    createdAt: component?.created_at || '',
  };
};

const normalizeSubmission = (submission) => ({
  id: Number(submission?.id || 0),
  componentId: Number(submission?.component_id || 0),
  submittedBy: String(submission?.submitted_by || ''),
  answerText: String(submission?.answer_text || ''),
  hasFile: Boolean(submission?.has_file),
  fileName: String(submission?.file_name || ''),
  fileDownloadPath: String(submission?.file_download_path || ''),
  files: Array.isArray(submission?.files)
    ? submission.files.map((file) => ({
      id: Number(file?.id || 0),
      fileName: String(file?.file_name || 'submission-file'),
      fileDownloadPath: String(file?.file_download_path || ''),
      fileSize: Number(file?.file_size || 0),
      createdAt: file?.created_at || '',
    }))
    : [],
  gradeScore: typeof submission?.grade_score === 'number' ? submission.grade_score : null,
  gradeFeedback: String(submission?.grade_feedback || ''),
  gradedBy: String(submission?.graded_by || ''),
  gradedAt: submission?.graded_at || '',
  appealText: String(submission?.appeal_text || ''),
  appealStatus: String(submission?.appeal_status || 'none'),
  appealResponse: String(submission?.appeal_response || ''),
  appealUpdatedAt: submission?.appeal_updated_at || '',
  createdAt: submission?.created_at || '',
  updatedAt: submission?.updated_at || '',
});

const normalizeMember = (member) => ({
  username: String(member?.username || ''),
  isCreator: Boolean(member?.is_creator),
  isTeacher: Boolean(member?.is_teacher),
  score: Number(member?.score || 0),
});

const normalizeChatThread = (item) => ({
  peerUsername: String(item?.peer_username || ''),
  lastMessage: String(item?.last_message || ''),
  lastMessageAt: item?.last_message_at || '',
  lastSenderUsername: String(item?.last_sender_username || ''),
  unreadCount: Number(item?.unread_count || 0),
});

const normalizeChatMessage = (item) => ({
  id: Number(item?.id || 0),
  courseId: Number(item?.course_id || 0),
  senderUsername: String(item?.sender_username || ''),
  recipientUsername: String(item?.recipient_username || ''),
  message: String(item?.message || ''),
  isRead: Boolean(item?.is_read),
  createdAt: item?.created_at || '',
  updatedAt: item?.updated_at || '',
});

const formatDateTime = (value, fallback = 'No date') => {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleString();
};

const getDeadlineMeta = (value) => {
  if (!value) return { hasDeadline: false, isClosed: false, label: '' };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { hasDeadline: false, isClosed: false, label: '' };
  return {
    hasDeadline: true,
    isClosed: Date.now() > parsed.getTime(),
    label: `Due ${parsed.toLocaleString()}`,
  };
};

const chatKey = (courseId, peerUsername) => `${courseId || ''}::${String(peerUsername || '').toLowerCase()}`;

const formatFileSize = (value) => {
  const size = Number(value || 0);
  if (!Number.isFinite(size) || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
};

export default function TeacherStudentCommunication() {
  const [searchParams] = useSearchParams();
  const currentUsername = getCurrentUsername();
  const currentUserIsTeacher = parseJson(localStorage.getItem(STORAGE_KEYS.USER_PROFILE), null)?.is_teacher === true;
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [sectionsMap, setSectionsMap] = useState({});
  const [componentsMap, setComponentsMap] = useState({});
  const [submissionsMap, setSubmissionsMap] = useState({});

  const [isLoading, setIsLoading] = useState(true);
  const [isCourseContentLoading, setIsCourseContentLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [isJoining, setIsJoining] = useState(false);
  const [courseActionId, setCourseActionId] = useState(null);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [joinStatus, setJoinStatus] = useState(null);

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const sidebarRef = useRef(null);
  const sidebarToggleRef = useRef(null);

  const [expandedSections, setExpandedSections] = useState({});

  const [isSubmissionModalOpen, setIsSubmissionModalOpen] = useState(false);
  const [submissionTarget, setSubmissionTarget] = useState(null);
  const [submissionAnswer, setSubmissionAnswer] = useState('');
  const [submissionFiles, setSubmissionFiles] = useState([]);
  const [submissionFileInputKey, setSubmissionFileInputKey] = useState(0);
  const [removeExistingSubmissionFileIds, setRemoveExistingSubmissionFileIds] = useState([]);
  const [isSubmittingResponse, setIsSubmittingResponse] = useState(false);

  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [isMessagesModalOpen, setIsMessagesModalOpen] = useState(false);
  const [courseMembersMap, setCourseMembersMap] = useState({});
  const [chatThreadsMap, setChatThreadsMap] = useState({});
  const [chatMessagesMap, setChatMessagesMap] = useState({});
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const [isMessagesLoading, setIsMessagesLoading] = useState(false);
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [isChatSending, setIsChatSending] = useState(false);
  const [activeChatPeerUsername, setActiveChatPeerUsername] = useState('');
  const [chatInput, setChatInput] = useState('');
  const chatScrollRef = useRef(null);

  const setFlash = (message, type = 'success') => {
    setError(type === 'error' ? message : '');
    setSuccess(type === 'success' ? message : '');
  };

  useEffect(() => {
    if (!error && !success) return undefined;
    const timeoutId = window.setTimeout(() => {
      setError('');
      setSuccess('');
    }, FLASH_TOAST_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [error, success]);

  useEffect(() => {
    const incomingSearch = String(searchParams.get('search') || '').trim();
    if (!incomingSearch) return;
    setSearchTerm(incomingSearch);
  }, [searchParams]);

  const fetchCourseMembers = async (courseId) => {
    const rows = await fetchInstance(`/api/teacher-courses/${courseId}/members`);
    return Array.isArray(rows) ? rows.map(normalizeMember) : [];
  };

  const fetchChatThreads = async (courseId) => {
    const rows = await fetchInstance(`/api/teacher-courses/${courseId}/chat/threads`);
    return Array.isArray(rows) ? rows.map(normalizeChatThread) : [];
  };

  const fetchChatMessages = async (courseId, peerUsername) => {
    const rows = await fetchInstance(`/api/teacher-courses/${courseId}/chat/${encodeURIComponent(peerUsername)}`);
    return Array.isArray(rows) ? rows.map(normalizeChatMessage) : [];
  };

  const loadJoinedCourses = async (preferredSlug = '') => {
    const rows = await fetchInstance('/api/teacher-courses/joined');
    const normalized = normalizeJoinedCourses(rows);
    setCourses(normalized);

    setSelectedCourseId((current) => {
      const byCurrent = normalized.find((item) => item.id === current);
      if (byCurrent) return byCurrent.id;
      if (preferredSlug) {
        const bySlug = normalized.find((item) => item.slug === preferredSlug);
        if (bySlug) return bySlug.id;
      }
      return normalized[0]?.id || null;
    });
  };

  useEffect(() => {
    let mounted = true;
    const boot = async () => {
      try {
        await loadJoinedCourses();
      } catch {
        if (!mounted) return;
        setError('Unable to load your joined courses right now.');
        setCourses([]);
        setSelectedCourseId(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    boot();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedCourseId) return;
    let mounted = true;
    const loadCourseContent = async () => {
      setIsCourseContentLoading(true);
      try {
        const [sectionsPayload, componentsPayload, mySubmissionsPayload, chatThreadsPayload, membersPayload] = await Promise.all([
          fetchInstance(`/api/teacher-courses/${selectedCourseId}/sections`),
          fetchInstance(`/api/teacher-courses/${selectedCourseId}/components`),
          fetchInstance(`/api/teacher-courses/${selectedCourseId}/my-submissions`),
          fetchInstance(`/api/teacher-courses/${selectedCourseId}/chat/threads`),
          fetchInstance(`/api/teacher-courses/${selectedCourseId}/members`),
        ]);

        if (!mounted) return;

        const sections = Array.isArray(sectionsPayload) ? sectionsPayload.map(normalizeSection) : [];
        const components = Array.isArray(componentsPayload) ? componentsPayload.map(normalizeComponent) : [];
        const submissionRows = Array.isArray(mySubmissionsPayload) ? mySubmissionsPayload.map(normalizeSubmission) : [];
        const submissionByComponent = submissionRows.reduce((acc, row) => {
          acc[row.componentId] = row;
          return acc;
        }, {});

        setSectionsMap((prev) => ({ ...prev, [selectedCourseId]: sections }));
        setComponentsMap((prev) => ({ ...prev, [selectedCourseId]: components }));
        setSubmissionsMap((prev) => ({ ...prev, [selectedCourseId]: submissionByComponent }));
        const threads = Array.isArray(chatThreadsPayload) ? chatThreadsPayload.map(normalizeChatThread) : [];
        const members = Array.isArray(membersPayload) ? membersPayload.map(normalizeMember) : [];
        setChatThreadsMap((prev) => ({ ...prev, [selectedCourseId]: threads }));
        setCourseMembersMap((prev) => ({ ...prev, [selectedCourseId]: members }));
      } catch (err) {
        if (!mounted) return;
        setError(String(err?.body?.detail || 'Unable to load this course content right now.'));
      } finally {
        if (mounted) setIsCourseContentLoading(false);
      }
    };
    loadCourseContent();
    return () => {
      mounted = false;
    };
  }, [selectedCourseId]);

  useEffect(() => {
    if (!isSidebarOpen) return;

    const handleOutsideClick = (event) => {
      const target = event.target;
      const clickedInsideSidebar = sidebarRef.current?.contains(target);
      const clickedSidebarToggle = sidebarToggleRef.current?.contains(target);
      if (!clickedInsideSidebar && !clickedSidebarToggle) {
        setIsSidebarOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isSidebarOpen]);

  const selectedCourse = useMemo(
    () => courses.find((course) => course.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  const filteredCourses = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return courses;
    return courses.filter((course) => (`${course.name} ${course.description}`).toLowerCase().includes(keyword));
  }, [courses, searchTerm]);

  const sortedCourses = useMemo(() => {
    return [...filteredCourses].sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      const aTime = new Date(a.createdAt || 0).getTime();
      const bTime = new Date(b.createdAt || 0).getTime();
      return bTime - aTime;
    });
  }, [filteredCourses]);

  const activeSections = useMemo(() => {
    if (!selectedCourseId) return [];
    const rows = sectionsMap[selectedCourseId] || [];
    return [...rows].sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id);
  }, [selectedCourseId, sectionsMap]);

  const activeComponents = useMemo(() => {
    if (!selectedCourseId) return [];
    const rows = componentsMap[selectedCourseId] || [];
    return [...rows].sort((a, b) => {
      const orderDelta = a.displayOrder - b.displayOrder;
      if (orderDelta !== 0) return orderDelta;
      return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    });
  }, [selectedCourseId, componentsMap]);

  const sectionRows = useMemo(() => {
    const bySection = new Map();
    activeComponents.forEach((item) => {
      const key = normalizeSectionTitle(item.sectionTitle).toLowerCase();
      if (!bySection.has(key)) bySection.set(key, []);
      bySection.get(key).push(item);
    });

    return activeSections.map((section) => ({
      ...section,
      items: bySection.get(section.title.toLowerCase()) || [],
    }));
  }, [activeSections, activeComponents]);

  const activeSubmissions = useMemo(
    () => submissionsMap[selectedCourseId] || {},
    [submissionsMap, selectedCourseId]
  );
  const activeCourseMembers = useMemo(
    () => courseMembersMap[selectedCourseId] || [],
    [courseMembersMap, selectedCourseId]
  );
  const activeChatThreads = useMemo(
    () => chatThreadsMap[selectedCourseId] || [],
    [chatThreadsMap, selectedCourseId]
  );
  const activeChatMessages = useMemo(
    () => chatMessagesMap[chatKey(selectedCourseId, activeChatPeerUsername)] || [],
    [chatMessagesMap, selectedCourseId, activeChatPeerUsername]
  );
  const unreadMessagesCount = useMemo(
    () => activeChatThreads.reduce((acc, item) => acc + Math.max(item.unreadCount || 0, 0), 0),
    [activeChatThreads]
  );
  const activeChatPeerMember = useMemo(
    () => activeCourseMembers.find((member) => member.username.toLowerCase() === activeChatPeerUsername.toLowerCase()) || null,
    [activeCourseMembers, activeChatPeerUsername]
  );
  const activeSubmissionForModal = useMemo(
    () => (submissionTarget ? activeSubmissions[submissionTarget.id] || null : null),
    [activeSubmissions, submissionTarget]
  );
  const submissionTargetDeadlineMeta = useMemo(
    () => getDeadlineMeta(submissionTarget?.dueAt),
    [submissionTarget]
  );
  const isSubmissionLocked = Boolean(
    submissionTarget && (!submissionTarget.responsesEnabled || submissionTargetDeadlineMeta.isClosed)
  );
  const teacherUsernames = useMemo(
    () => new Set(activeCourseMembers.filter((member) => member.isTeacher).map((member) => member.username.toLowerCase())),
    [activeCourseMembers]
  );
  const hasTeacherBadge = (username) => {
    const key = String(username || '').toLowerCase();
    if (!key) return false;
    if (key === currentUsername.toLowerCase()) return currentUserIsTeacher || teacherUsernames.has(key);
    return teacherUsernames.has(key);
  };

  useEffect(() => {
    if (!isChatModalOpen || !chatScrollRef.current) return;
    chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, [isChatModalOpen, activeChatMessages, activeChatPeerUsername]);

  useEffect(() => {
    setExpandedSections((prev) => {
      const next = {};
      sectionRows.forEach((section, index) => {
        const key = `${selectedCourseId}:${section.title}`;
        next[key] = prev[key] ?? index === 0;
      });
      return next;
    });
  }, [sectionRows, selectedCourseId]);

  const toggleSection = (sectionTitle) => {
    if (!selectedCourseId) return;
    const key = `${selectedCourseId}:${sectionTitle}`;
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const closeSubmissionModal = () => {
    setIsSubmissionModalOpen(false);
    setSubmissionTarget(null);
    setSubmissionAnswer('');
    setSubmissionFiles([]);
    setSubmissionFileInputKey((value) => value + 1);
    setRemoveExistingSubmissionFileIds([]);
    setIsSubmittingResponse(false);
  };

  const openSubmissionModal = (component) => {
    if (!component?.responsesEnabled) {
      setFlash('Responses are disabled for this item.', 'error');
      return;
    }
    if (getDeadlineMeta(component?.dueAt).isClosed) {
      setFlash('Closed. Deadline passed.', 'error');
      return;
    }
    const existing = activeSubmissions[component.id];
    setSubmissionTarget(component);
    setSubmissionAnswer(existing?.answerText || '');
    setSubmissionFiles([]);
    setSubmissionFileInputKey((value) => value + 1);
    setRemoveExistingSubmissionFileIds([]);
    setIsSubmissionModalOpen(true);
  };

  const closeMembersModal = () => {
    setIsMembersModalOpen(false);
    setIsMembersLoading(false);
  };

  const openMembersModal = async () => {
    if (!selectedCourseId) return;
    setIsMembersModalOpen(true);
    setIsMembersLoading(true);
    setError('');
    try {
      const rows = await fetchCourseMembers(selectedCourseId);
      setCourseMembersMap((prev) => ({ ...prev, [selectedCourseId]: rows }));
    } catch (err) {
      setError(String(err?.body?.detail || 'Unable to load course members right now.'));
    } finally {
      setIsMembersLoading(false);
    }
  };

  const closeMessagesModal = () => {
    setIsMessagesModalOpen(false);
    setIsMessagesLoading(false);
  };

  const openMessagesModal = async () => {
    if (!selectedCourseId) return;
    setIsMessagesModalOpen(true);
    setIsMessagesLoading(true);
    setError('');
    try {
      const [threadRows, memberRows] = await Promise.all([
        fetchChatThreads(selectedCourseId),
        fetchCourseMembers(selectedCourseId),
      ]);
      setChatThreadsMap((prev) => ({ ...prev, [selectedCourseId]: threadRows }));
      setCourseMembersMap((prev) => ({ ...prev, [selectedCourseId]: memberRows }));
    } catch (err) {
      setError(String(err?.body?.detail || 'Unable to load your messages right now.'));
    } finally {
      setIsMessagesLoading(false);
    }
  };

  const closeChatModal = () => {
    setIsChatModalOpen(false);
    setActiveChatPeerUsername('');
    setIsChatLoading(false);
    setIsChatSending(false);
    setChatInput('');
  };

  const openChatModal = async (peerUsername) => {
    if (!selectedCourseId || !peerUsername) return;
    setIsMembersModalOpen(false);
    setIsMessagesModalOpen(false);
    setIsChatModalOpen(true);
    setActiveChatPeerUsername(peerUsername);
    setIsChatLoading(true);
    setError('');
    try {
      const rows = await fetchChatMessages(selectedCourseId, peerUsername);
      setChatMessagesMap((prev) => ({
        ...prev,
        [chatKey(selectedCourseId, peerUsername)]: rows,
      }));
      const threads = await fetchChatThreads(selectedCourseId);
      setChatThreadsMap((prev) => ({ ...prev, [selectedCourseId]: threads }));
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to open this chat right now.'), 'error');
    } finally {
      setIsChatLoading(false);
    }
  };

  const handleSendChatMessage = async (event) => {
    event.preventDefault();
    if (!selectedCourseId || !activeChatPeerUsername) return;
    const message = chatInput.trim();
    if (!message) {
      setFlash('Message text is required.', 'error');
      return;
    }

    setIsChatSending(true);
    setError('');
    setSuccess('');
    try {
      const created = await fetchInstance(`/api/teacher-courses/${selectedCourseId}/chat/${encodeURIComponent(activeChatPeerUsername)}`, 'POST', {
        message,
      });
      const normalized = normalizeChatMessage(created);
      const key = chatKey(selectedCourseId, activeChatPeerUsername);
      setChatMessagesMap((prev) => ({
        ...prev,
        [key]: [...(prev[key] || []), normalized],
      }));
      setChatInput('');
      const threads = await fetchChatThreads(selectedCourseId);
      setChatThreadsMap((prev) => ({ ...prev, [selectedCourseId]: threads }));
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to send message right now.'), 'error');
    } finally {
      setIsChatSending(false);
    }
  };

  const handleJoinClass = async (event) => {
    event.preventDefault();
    setJoinStatus(null);

    const rawCode = joinCode.trim();
    const rawPassword = joinPassword.trim();
    if (!rawCode || !rawPassword) {
      setJoinStatus({ type: 'error', message: 'Please enter both class code and class password.' });
      return;
    }

    setIsJoining(true);
    try {
      const joined = await fetchInstance('/api/courses/join', 'POST', {
        join_code: rawCode,
        password: rawPassword,
      });
      await loadJoinedCourses(String(joined?.course_slug || ''));

      setJoinCode('');
      setJoinPassword('');
      setJoinStatus({ type: 'success', message: 'Class joined successfully.' });
      setFlash('Course joined. You can now view its full content.');
    } catch (err) {
      const detail = err?.body?.detail;
      if (err?.status === 404) {
        setJoinStatus({ type: 'error', message: 'No course exists with this code.' });
      } else if (err?.status === 400 && detail === 'Incorrect course password') {
        setJoinStatus({ type: 'error', message: 'Incorrect class password.' });
      } else if (err?.status === 409) {
        setJoinStatus({ type: 'error', message: 'You already joined this class.' });
      } else {
        setJoinStatus({ type: 'error', message: 'Unable to join this class right now. Please try again.' });
      }
    } finally {
      setIsJoining(false);
    }
  };

  const handleToggleCoursePin = async (course) => {
    if (!course?.id) return;
    setCourseActionId(course.id);
    setError('');
    setSuccess('');
    try {
      const nextPinned = !course.isPinned;
      await fetchInstance(`/api/teacher-courses/${course.id}/pin`, 'PUT', { is_pinned: nextPinned });
      setCourses((prev) => prev.map((row) => (
        row.id === course.id ? { ...row, isPinned: nextPinned } : row
      )));
      setFlash(nextPinned ? 'Course pinned to top.' : 'Course unpinned.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to update course pin status right now.'), 'error');
    } finally {
      setCourseActionId(null);
    }
  };

  const handleLeaveCourse = async (course) => {
    if (!course?.id) return;
    const confirmed = window.confirm(`Leave "${course.name}"?\n\nYou will lose access to this course content and chats.`);
    if (!confirmed) return;

    setCourseActionId(course.id);
    setError('');
    setSuccess('');
    try {
      await fetchInstance(`/api/teacher-courses/${course.id}/leave`, 'DELETE');
      setCourses((prev) => {
        const next = prev.filter((item) => item.id !== course.id);
        setSelectedCourseId((current) => (current === course.id ? next[0]?.id || null : current));
        return next;
      });
      setSectionsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setComponentsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setSubmissionsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setCourseMembersMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setChatThreadsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setFlash('You left the course successfully.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to leave this course right now.'), 'error');
    } finally {
      setCourseActionId(null);
    }
  };

  const handleSaveSubmission = async (event) => {
    event.preventDefault();
    if (!submissionTarget || !selectedCourseId) return;
    if (!submissionTarget.responsesEnabled) {
      setFlash('Responses are disabled for this item.', 'error');
      return;
    }
    if (getDeadlineMeta(submissionTarget.dueAt).isClosed) {
      setFlash('Closed. Deadline passed.', 'error');
      return;
    }

    setIsSubmittingResponse(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('answer_text', submissionAnswer || '');
      if (removeExistingSubmissionFileIds.length > 0) {
        formData.append('remove_file_ids', JSON.stringify(removeExistingSubmissionFileIds));
      }
      submissionFiles.forEach((file) => formData.append('files', file));

      const saved = await fetchInstance(
        `/api/teacher-courses/${selectedCourseId}/components/${submissionTarget.id}/my-submission`,
        'PUT',
        formData
      );
      const normalized = normalizeSubmission(saved);
      setSubmissionsMap((prev) => ({
        ...prev,
        [selectedCourseId]: {
          ...(prev[selectedCourseId] || {}),
          [normalized.componentId]: normalized,
        },
      }));
      closeSubmissionModal();
      setFlash('Your response was saved successfully.');
    } catch (err) {
      setError(String(err?.body?.detail || 'Unable to save your response right now.'));
    } finally {
      setIsSubmittingResponse(false);
    }
  };

  const handleMarkExistingSubmissionFileForRemoval = (fileId) => {
    setRemoveExistingSubmissionFileIds((prev) => (
      prev.includes(fileId) ? prev : [...prev, fileId]
    ));
  };

  const handleUndoExistingSubmissionFileRemoval = (fileId) => {
    setRemoveExistingSubmissionFileIds((prev) => prev.filter((id) => id !== fileId));
  };

  const handleSubmissionFilesSelected = (event) => {
    const picked = Array.from(event.target.files || []);
    if (!picked.length) return;
    setSubmissionFiles((prev) => [...prev, ...picked]);
    setSubmissionFileInputKey((value) => value + 1);
  };

  const handleRemovePendingSubmissionFile = (index) => {
    setSubmissionFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleDownloadProtectedFile = async (filePath, fallbackFilename) => {
    if (!filePath) return;
    try {
      await downloadWithAuth(filePath, fallbackFilename || 'download-file');
    } catch (err) {
      setFlash(String(err?.message || 'Unable to download file.'), 'error');
    }
  };

  if (isLoading) {
    return (
      <div className="tsc4courses-shell">
        <div className="tsc4courses-loading">Loading courses...</div>
      </div>
    );
  }

  return (
    <div className="tsc4courses-shell">
      {(error || success) ? (
        <div className="tsc4courses-alert-float-stack" aria-live="polite" aria-atomic="true">
          {error ? (
            <button type="button" className="tsc4courses-alert is-error is-floating" onClick={() => setError('')}>
              {error}
            </button>
          ) : null}
          {success ? (
            <button type="button" className="tsc4courses-alert is-success is-floating" onClick={() => setSuccess('')}>
              {success}
            </button>
          ) : null}
        </div>
      ) : null}
      <section className="tsc4courses-frame" aria-label="Courses">
        <header className="tsc4courses-topbar">
          <div className="tsc4courses-topbar-left">
            <Link to="/" className="tsc4courses-home-link">Back to Home</Link>
          </div>
          <div className="tsc4courses-topbar-center">
            <div className="tsc4courses-signboard">
              <p className="tsc4courses-kicker">Learning Hub</p>
              <h1 className="tsc4courses-title">Courses</h1>
            </div>
          </div>
          <div className="tsc4courses-topbar-actions">
            <button
              type="button"
              className="tsc4courses-sidebar-toggle"
              ref={sidebarToggleRef}
              onClick={() => setIsSidebarOpen((prev) => !prev)}
            >
              Classes
            </button>
            <button
              type="button"
              className="tsc4courses-join-launch-btn"
              onClick={() => {
                setJoinStatus(null);
                setIsJoinModalOpen(true);
              }}
            >
              Join Class
            </button>
            <span className="tsc4courses-count">{courses.length} course{courses.length === 1 ? '' : 's'}</span>
          </div>
        </header>

        <aside className={`tsc4courses-sidebar ${isSidebarOpen ? 'is-open' : ''}`} ref={sidebarRef}>
          <div className="tsc4courses-sidebar-head">
            <p className="tsc4courses-sidebar-title">Your Courses</p>
            <button
              type="button"
              className="tsc4courses-sidebar-close"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close class sidebar"
            >
              x
            </button>
          </div>

          <label className="tsc4courses-search-wrap" htmlFor="tsc4courses-search">
            <input
              id="tsc4courses-search"
              className="tsc4courses-search"
              type="text"
              placeholder="Search your courses..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </label>

          <div className="tsc4courses-sidebar-list">
            {sortedCourses.map((course) => (
              <div key={course.id} className={`tsc4courses-item ${selectedCourseId === course.id ? 'is-active' : ''}`}>
                <button
                  type="button"
                  className="tsc4courses-item-main"
                  onClick={() => {
                    setSelectedCourseId(course.id);
                    setIsSidebarOpen(false);
                  }}
                >
                  <span className="tsc4courses-item-dot" />
                  <span className="tsc4courses-item-text">
                    <span className="tsc4courses-item-name">{course.name}</span>
                    {course.isPinned ? <span className="tsc4courses-pin-dot" title="Pinned course">📌</span> : null}
                  </span>
                </button>
                <div className="tsc4courses-item-actions">
                  <button
                    type="button"
                    className="tsc4courses-item-action-btn"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleToggleCoursePin(course);
                    }}
                    disabled={courseActionId === course.id}
                    title={course.isPinned ? 'Unpin course' : 'Pin course'}
                  >
                    {course.isPinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    className="tsc4courses-item-action-btn tsc4courses-item-action-btn-danger"
                    onClick={(event) => {
                      event.stopPropagation();
                      handleLeaveCourse(course);
                    }}
                    disabled={courseActionId === course.id || course.creatorUsername.toLowerCase() === currentUsername.toLowerCase()}
                    title={course.creatorUsername.toLowerCase() === currentUsername.toLowerCase() ? 'Course owner cannot leave' : 'Leave course'}
                  >
                    Leave
                  </button>
                </div>
              </div>
            ))}
            {!courses.length ? <p className="tsc4courses-search-empty">No classes available.</p> : null}
            {Boolean(courses.length) && !sortedCourses.length ? (
              <p className="tsc4courses-search-empty">No matching course found.</p>
            ) : null}
          </div>
        </aside>

        <main className="tsc4courses-main">
          {!selectedCourse ? (
            <div className="tsc4courses-empty">
              <h2>No class selected yet.</h2>
              <p>Join a class or select one from the sidebar to open course content.</p>
            </div>
          ) : (
            <div className="tsc4courses-workspace">
              <div className="tsc4courses-main-head">
                <div className="tsc4courses-main-head-top">
                  <div className="tsc4courses-main-head-title">
                    <h2>{selectedCourse.name}</h2>
                    <p>{selectedCourse.description || 'No description provided.'}</p>
                  </div>
                  <div className="tsc4courses-main-head-actions">
                    <button
                      type="button"
                      className="tsc4courses-head-btn tsc4courses-head-btn-alt"
                      onClick={() => handleToggleCoursePin(selectedCourse)}
                      disabled={courseActionId === selectedCourse.id}
                    >
                      {selectedCourse.isPinned ? 'Unpin Course' : 'Pin Course'}
                    </button>
                    <button
                      type="button"
                      className="tsc4courses-head-btn tsc4courses-head-btn-danger"
                      onClick={() => handleLeaveCourse(selectedCourse)}
                      disabled={courseActionId === selectedCourse.id || selectedCourse.creatorUsername.toLowerCase() === currentUsername.toLowerCase()}
                    >
                      Leave Course
                    </button>
                    <button type="button" className="tsc4courses-head-btn" onClick={openMessagesModal}>
                      Messages
                      {unreadMessagesCount > 0 ? (
                        <span className="tsc4courses-unread-badge">{unreadMessagesCount}</span>
                      ) : null}
                    </button>
                    <button type="button" className="tsc4courses-head-btn tsc4courses-head-btn-alt" onClick={openMembersModal}>
                      Members
                    </button>
                  </div>
                </div>
                <div className="tsc4courses-meta-grid">
                  <div>
                    <span>Teacher</span>
                    <strong>
                      {selectedCourse.creatorUsername || 'Unknown'}
                      {hasTeacherBadge(selectedCourse.creatorUsername) ? <span className="tsc4courses-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                    </strong>
                  </div>
                  <div>
                    <span>Members</span>
                    <strong>{selectedCourse.membersCount}</strong>
                  </div>
                  <div>
                    <span>Created</span>
                    <strong>{formatDateTime(selectedCourse.createdAt, 'Recently')}</strong>
                  </div>
                </div>
              </div>

              {isCourseContentLoading ? (
                <div className="tsc4courses-loading-inline">Loading course content...</div>
              ) : !sectionRows.length ? (
                <div className="tsc4courses-empty-inline">No course content has been published yet.</div>
              ) : (
                <div className="tsc4courses-sections-wrap">
                  {sectionRows.map((section) => {
                    const sectionKey = `${selectedCourseId}:${section.title}`;
                    const isOpen = expandedSections[sectionKey];
                    return (
                      <section className="tsc4courses-section-card" key={section.id}>
                        <div className={`tsc4courses-section-head ${isOpen ? 'is-open' : ''}`}>
                          <button
                            type="button"
                            className="tsc4courses-section-toggle"
                            onClick={() => toggleSection(section.title)}
                          >
                            <div className="tsc4courses-section-head-text">
                              <h3>{section.title}</h3>
                              <span>{section.items.length} item(s)</span>
                            </div>
                            <span className="tsc4courses-section-arrow">{isOpen ? '-' : '+'}</span>
                          </button>
                        </div>

                        {isOpen ? (
                          <div className="tsc4courses-section-body">
                            {!section.items.length ? (
                              <div className="tsc4courses-empty-inline">No items in this section yet.</div>
                            ) : (
                              section.items.map((component, index) => {
                                const mySubmission = activeSubmissions[component.id];
                                const dueMeta = getDeadlineMeta(component.dueAt);
                                const canSubmitResponse = component.responsesEnabled && !dueMeta.isClosed;
                                const hasComponentFiles = Array.isArray(component.files) && component.files.length > 0;
                                const showComponentMeta = Boolean(component.resourceUrl || hasComponentFiles || dueMeta.hasDeadline);
                                return (
                                  <article key={component.id} className="tsc4courses-component-card">
                                    <div className="tsc4courses-component-meta">
                                      <span className={`tsc4courses-type-pill type-${component.itemType}`}>
                                        {COMPONENT_TYPE_LABELS[component.itemType] || component.itemType}
                                      </span>
                                      <span className="tsc4courses-order-pill">Item {index + 1}</span>
                                    </div>

                                    <h4>{component.title || 'Untitled component'}</h4>
                                    {component.description ? (
                                      <p>{component.description}</p>
                                    ) : (
                                      <p className="tsc4courses-muted">No description provided.</p>
                                    )}

                                    {showComponentMeta ? (
                                      <div className="tsc4courses-component-foot">
                                        <div className="tsc4courses-resource-row">
                                          {component.resourceUrl ? (
                                            <a href={component.resourceUrl} target="_blank" rel="noreferrer noopener">
                                              Open resource link
                                            </a>
                                          ) : null}
                                          {!component.resourceUrl && hasComponentFiles ? component.files.map((file) => (
                                            <button
                                              key={`${component.id}-${file.id}-${file.fileName}`}
                                              type="button"
                                              className="tsc4courses-submission-file tsc4courses-link-btn"
                                              onClick={() => handleDownloadProtectedFile(file.fileDownloadPath, file.fileName || 'material')}
                                            >
                                              {file.fileName} {file.fileSize ? `(${formatFileSize(file.fileSize)})` : ''}
                                            </button>
                                          )) : null}
                                        </div>
                                        {dueMeta.hasDeadline ? (
                                          <span className={dueMeta.isClosed ? 'tsc4courses-deadline-closed' : ''}>
                                            {dueMeta.isClosed ? 'Closed' : dueMeta.label}
                                          </span>
                                        ) : null}
                                      </div>
                                    ) : null}

                                    {component.responsesEnabled ? (
                                      <div className="tsc4courses-response-actions">
                                        {canSubmitResponse ? (
                                          <button
                                            type="button"
                                            className="tsc4courses-response-btn"
                                            onClick={() => openSubmissionModal(component)}
                                          >
                                            {mySubmission ? 'Edit your response' : 'Submit response'}
                                          </button>
                                        ) : null}
                                      </div>
                                    ) : null}

                                    {mySubmission ? (
                                      <div className="tsc4courses-submission-card">
                                        {typeof mySubmission.gradeScore === 'number' ? (
                                          <div className="tsc4courses-teacher-grade">
                                            <strong>Grade</strong>
                                            <span>{mySubmission.gradeScore}/100</span>
                                          </div>
                                        ) : null}
                                        {mySubmission.gradeFeedback ? (
                                          <div className="tsc4courses-teacher-note">
                                            <div className="tsc4courses-teacher-note-head">
                                              <strong>Teacher Note</strong>
                                              {mySubmission.gradedAt ? <span>{formatDateTime(mySubmission.gradedAt, 'Recently')}</span> : null}
                                            </div>
                                            <p>{mySubmission.gradeFeedback}</p>
                                          </div>
                                        ) : null}
                                        {Array.isArray(mySubmission.files) && mySubmission.files.length > 0 ? (
                                          <div className="tsc4courses-submission-files">
                                            {mySubmission.files.map((file) => (
                                              <button
                                                key={`${mySubmission.id}-${file.id}`}
                                                type="button"
                                                className="tsc4courses-submission-file tsc4courses-link-btn"
                                                onClick={() => handleDownloadProtectedFile(file.fileDownloadPath, file.fileName || 'submission-file')}
                                              >
                                                {file.fileName} {file.fileSize ? `(${formatFileSize(file.fileSize)})` : ''}
                                              </button>
                                            ))}
                                          </div>
                                        ) : null}
                                      </div>
                                    ) : null}
                                  </article>
                                );
                              })
                            )}
                          </div>
                        ) : null}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </section>

      {isJoinModalOpen ? (
        <div className="tsc4courses-modal-overlay" onClick={() => setIsJoinModalOpen(false)}>
          <div className="tsc4courses-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tsc4courses-modal-header">
              <h3>Join a Class</h3>
              <button
                type="button"
                className="tsc4courses-modal-close"
                onClick={() => setIsJoinModalOpen(false)}
                aria-label="Close"
              >
                x
              </button>
            </div>
            <form className="tsc4courses-join-form" onSubmit={handleJoinClass}>
              <input
                type="text"
                value={joinCode}
                onChange={(event) => setJoinCode(event.target.value)}
                className="tsc4courses-join-input"
                placeholder="Class code"
              />
              <input
                type="password"
                value={joinPassword}
                onChange={(event) => setJoinPassword(event.target.value)}
                className="tsc4courses-join-input"
                placeholder="Class password"
              />
              <button type="submit" className="tsc4courses-join-button" disabled={isJoining}>
                {isJoining ? 'Joining...' : 'Join Class'}
              </button>
            </form>
            {joinStatus ? (
              <p className={`tsc4courses-join-status ${joinStatus.type === 'error' ? 'is-error' : 'is-success'}`}>
                {joinStatus.message}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}

      {isSubmissionModalOpen ? (
        <div className="tsc4courses-modal-overlay" onClick={closeSubmissionModal}>
          <div className="tsc4courses-modal tsc4courses-response-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tsc4courses-modal-header">
              <h3>{submissionTarget?.title || 'Submit response'}</h3>
              <button type="button" className="tsc4courses-modal-close" onClick={closeSubmissionModal} aria-label="Close">
                x
              </button>
            </div>
            {isSubmissionLocked ? <p className="tsc4courses-response-closed">Closed</p> : null}

            <form className="tsc4courses-response-form" onSubmit={handleSaveSubmission}>
              <label>
                Response text
                <textarea
                  className="tsc4courses-response-textarea"
                  rows={6}
                  value={submissionAnswer}
                  onChange={(event) => setSubmissionAnswer(event.target.value)}
                  placeholder="Write your answer, explanation, or notes..."
                  disabled={isSubmissionLocked}
                />
              </label>

              <label>
                Upload files (optional, max 50MB each)
                <input
                  key={submissionFileInputKey}
                  type="file"
                  multiple
                  className="tsc4courses-response-file-input"
                  onChange={handleSubmissionFilesSelected}
                  disabled={isSubmissionLocked}
                />
              </label>

              {activeSubmissionForModal?.files?.length ? (
                <div className="tsc4courses-files-panel">
                  <strong>Previously uploaded files</strong>
                  <div className="tsc4courses-files-list">
                    {activeSubmissionForModal.files.map((file) => {
                      const isMarkedForRemoval = removeExistingSubmissionFileIds.includes(file.id);
                      return (
                        <div key={`existing-${file.id}`} className={`tsc4courses-pending-file-row ${isMarkedForRemoval ? 'is-marked' : ''}`}>
                          <button
                            type="button"
                            className="tsc4courses-submission-file tsc4courses-link-btn"
                            onClick={() => handleDownloadProtectedFile(file.fileDownloadPath, file.fileName || 'submission-file')}
                          >
                            {file.fileName}
                          </button>
                          <span>{file.fileSize ? formatFileSize(file.fileSize) : ''}</span>
                          {isMarkedForRemoval ? (
                            <button
                              type="button"
                              className="tsc4courses-item-action-btn"
                              onClick={() => handleUndoExistingSubmissionFileRemoval(file.id)}
                              disabled={isSubmissionLocked}
                            >
                              Undo
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="tsc4courses-item-action-btn tsc4courses-item-action-btn-danger"
                              onClick={() => handleMarkExistingSubmissionFileForRemoval(file.id)}
                              disabled={isSubmissionLocked}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {submissionFiles.length ? (
                <div className="tsc4courses-files-panel">
                  <strong>New files to upload</strong>
                  <div className="tsc4courses-files-list">
                    {submissionFiles.map((file, index) => (
                      <div key={`${file.name}-${index}`} className="tsc4courses-pending-file-row">
                        <span>{file.name}</span>
                        <span>{formatFileSize(file.size)}</span>
                        <button type="button" className="tsc4courses-item-action-btn tsc4courses-item-action-btn-danger" onClick={() => handleRemovePendingSubmissionFile(index)} disabled={isSubmissionLocked}>
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <button type="submit" className="tsc4courses-join-button" disabled={isSubmittingResponse || isSubmissionLocked}>
                {isSubmittingResponse ? 'Saving...' : 'Save Response'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {isMessagesModalOpen ? (
        <div className="tsc4courses-modal-overlay" onClick={closeMessagesModal}>
          <div className="tsc4courses-modal tsc4courses-messages-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tsc4courses-modal-header">
              <h3>Chats</h3>
              <button type="button" className="tsc4courses-modal-close" onClick={closeMessagesModal} aria-label="Close">
                x
              </button>
            </div>

            {isMessagesLoading ? (
              <p className="tsc4courses-muted">Loading chats...</p>
            ) : activeChatThreads.length === 0 ? (
              <p className="tsc4courses-muted">No chats yet. Start from Members.</p>
            ) : (
              <div className="tsc4courses-messages-list">
                {activeChatThreads.map((thread) => (
                  <article
                    key={thread.peerUsername}
                    className={`tsc4courses-message-card ${thread.unreadCount > 0 ? 'is-unread' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => openChatModal(thread.peerUsername)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openChatModal(thread.peerUsername);
                      }
                    }}
                  >
                    <div className="tsc4courses-message-head">
                      <div className="tsc4courses-message-head-main">
                        <UserAvatarCircle username={thread.peerUsername} size={34} />
                        <div>
                          <strong>
                            {thread.peerUsername}
                            {hasTeacherBadge(thread.peerUsername) ? <span className="tsc4courses-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                          </strong>
                          <span>{formatDateTime(thread.lastMessageAt, 'Recently')}</span>
                        </div>
                      </div>
                      {thread.unreadCount > 0 ? <span className="tsc4courses-message-read-pill">{thread.unreadCount} new</span> : null}
                    </div>
                    <p>{thread.lastMessage || 'No message yet.'}</p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {isMembersModalOpen ? (
        <div className="tsc4courses-modal-overlay" onClick={closeMembersModal}>
          <div className="tsc4courses-modal tsc4courses-members-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tsc4courses-modal-header">
              <h3>Course Members</h3>
              <button type="button" className="tsc4courses-modal-close" onClick={closeMembersModal} aria-label="Close">
                x
              </button>
            </div>

            {isMembersLoading ? (
              <p className="tsc4courses-muted">Loading members...</p>
            ) : activeCourseMembers.length === 0 ? (
              <p className="tsc4courses-muted">No members found.</p>
            ) : (
              <div className="tsc4courses-members-list">
                {activeCourseMembers.map((member) => (
                  <div key={member.username} className="tsc4courses-member-row">
                    <div className="tsc4courses-member-main">
                      <UserAvatarCircle username={member.username} size={38} />
                      <div className="tsc4courses-member-meta">
                        <div className="tsc4courses-member-title">
                          <strong>
                            {member.username}
                            {member.isTeacher ? <span className="tsc4courses-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                          </strong>
                          {member.isCreator ? <span className="tsc4courses-member-owner-pill">Owner</span> : null}
                        </div>
                        <span>Score: {member.score}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="tsc4courses-head-btn"
                      onClick={() => openChatModal(member.username)}
                      disabled={!member.username || member.username.toLowerCase() === currentUsername.toLowerCase()}
                    >
                      Open Chat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {isChatModalOpen ? (
        <div className="tsc4courses-modal-overlay" onClick={closeChatModal}>
          <div className="tsc4courses-modal tsc4courses-chat-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tsc4courses-modal-header">
              <h3>Chat With {activeChatPeerUsername || 'Member'}</h3>
              <button type="button" className="tsc4courses-modal-close" onClick={closeChatModal} aria-label="Close">
                x
              </button>
            </div>

            <div className="tsc4courses-chat-head">
              <UserAvatarCircle username={activeChatPeerUsername} size={42} />
              <div>
                <strong>
                  {activeChatPeerUsername || 'Member'}
                  {hasTeacherBadge(activeChatPeerUsername) ? <span className="tsc4courses-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                </strong>
                <span>{activeChatPeerMember ? `Score: ${activeChatPeerMember.score}` : 'Course member'}</span>
              </div>
            </div>

            <div className="tsc4courses-chat-body" ref={chatScrollRef}>
              {isChatLoading ? (
                <p className="tsc4courses-muted">Loading chat...</p>
              ) : activeChatMessages.length === 0 ? (
                <p className="tsc4courses-muted">No messages yet. Say hello.</p>
              ) : (
                activeChatMessages.map((msg) => {
                  const isMine = msg.senderUsername.toLowerCase() === currentUsername.toLowerCase();
                  return (
                    <div key={msg.id} className={`tsc4courses-chat-row ${isMine ? 'is-me' : 'is-peer'}`}>
                      {!isMine ? <UserAvatarCircle username={msg.senderUsername} size={30} /> : null}
                      <div className={`tsc4courses-chat-bubble ${isMine ? 'is-me' : 'is-peer'}`}>
                        <p>{msg.message}</p>
                        <span>{formatDateTime(msg.createdAt, 'Now')}</span>
                      </div>
                      {isMine ? <UserAvatarCircle username={currentUsername} size={30} /> : null}
                    </div>
                  );
                })
              )}
            </div>

            <form className="tsc4courses-chat-input-row" onSubmit={handleSendChatMessage}>
              <input
                type="text"
                className="tsc4courses-chat-input"
                value={chatInput}
                maxLength={3000}
                onChange={(event) => setChatInput(event.target.value)}
                placeholder="Type your message..."
              />
              <button type="submit" className="tsc4courses-join-button" disabled={isChatSending}>
                {isChatSending ? 'Sending...' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
