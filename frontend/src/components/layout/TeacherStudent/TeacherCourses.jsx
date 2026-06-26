// frontend/src/components/layout/TeacherStudent/TeacherCourses.jsx
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { STORAGE_KEYS } from '../../../constants/storage.constants';
import fetchInstance from '../../../api/fetchInstance';
import downloadWithAuth from '../../../api/downloadWithAuth';
import UserAvatarCircle from '../../common/UserAvatarCircle';
import './TeacherCourses.css';

const COMPONENT_TYPE_OPTIONS = [
  { value: 'lesson', label: 'Lesson' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'quiz', label: 'Quiz' },
  { value: 'exam', label: 'Exam' },
  { value: 'video', label: 'Video' },
  { value: 'pdf', label: 'PDF' },
];

const COMPONENT_TYPE_LABELS = COMPONENT_TYPE_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});

const COMPONENT_TYPE_CONFIG = {
  lesson: { descriptionPlaceholder: 'Write lesson instructions, plan, and reading notes.', showResourceUrl: false, requiresDeadline: false, upload: null },
  assignment: { descriptionPlaceholder: 'Describe what students should submit.', showResourceUrl: true, requiresDeadline: true, upload: null },
  quiz: { descriptionPlaceholder: 'Write quiz rules or provide quiz details.', showResourceUrl: false, requiresDeadline: true, upload: { accept: '.txt,.md,.markdown,.csv,.json,.log,.pdf,.doc,.docx,.ppt,.pptx,.rtf,.odt,.odp,text/*,application/json,text/csv,application/csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/rtf', hint: 'Optional: upload up to 5 files (txt/pdf/word/powerpoint), each max 20MB.', required: false, maxFiles: 5 } },
  exam: { descriptionPlaceholder: 'Write exam rules and scoring details.', showResourceUrl: false, requiresDeadline: true, upload: { accept: '.txt,.md,.markdown,.csv,.json,.log,.pdf,.doc,.docx,.ppt,.pptx,.rtf,.odt,.odp,text/*,application/json,text/csv,application/csv,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/rtf', hint: 'Optional: upload up to 5 files (txt/pdf/word/powerpoint), each max 20MB.', required: false, maxFiles: 5 } },
  video: { descriptionPlaceholder: 'Briefly explain what students should watch.', showResourceUrl: false, requiresDeadline: false, upload: { accept: 'video/*,.mp4,.webm,.mov,.mkv,.avi,.m4v', hint: 'Upload one video file (max 200MB).', required: true } },
  pdf: { descriptionPlaceholder: 'Briefly explain this PDF material.', showResourceUrl: false, requiresDeadline: false, upload: { accept: '.pdf,application/pdf', hint: 'Upload one PDF file (max 20MB). Max 5 PDF files per course.', required: true } },
};

const VIDEO_ALLOWED_EXTENSIONS = ['.mp4', '.webm', '.mov', '.mkv', '.avi', '.m4v'];
const DOC_ALLOWED_EXTENSIONS = ['.txt', '.md', '.markdown', '.csv', '.json', '.log', '.pdf', '.doc', '.docx', '.ppt', '.pptx', '.rtf', '.odt', '.odp'];
const SIDEBAR_BREAKPOINT = 700;
const MAX_DRAFT_ITEMS = 5;
const MAX_VIDEO_FILE_SIZE_BYTES = 200 * 1024 * 1024;
const MAX_PDF_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_COMPONENT_DOC_FILE_SIZE_BYTES = 20 * 1024 * 1024;
const MAX_PDF_FILES = 5;
const FLASH_TOAST_DURATION_MS = 4200;
const DEFAULT_SECTION_TITLE = 'General';
const SECTION_MARKER_START = '[[TC2_SECTION:';
const SECTION_MARKER_END = ']]';
const RESPONSES_MARKER_START = '[[TC2_RESPONSES:';
const RESPONSES_MARKER_END = ']]';
const DEFAULT_RESPONSES_ENABLED_TYPES = new Set(['lesson', 'assignment', 'quiz', 'exam']);

function defaultResponsesEnabledForType(itemType) {
  return DEFAULT_RESPONSES_ENABLED_TYPES.has(String(itemType || '').toLowerCase());
}

function createDraft(itemType = 'lesson', sectionTitle = DEFAULT_SECTION_TITLE) {
  return {
    localId: `draft-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`,
    itemType,
    sectionTitle,
    title: '',
    description: '',
    resourceUrl: '',
    dueAt: '',
    responsesEnabled: defaultResponsesEnabledForType(itemType),
    files: [],
    fileInputKey: 0,
    existingFiles: [],
    removeExistingFileIds: [],
  };
}

function parseJson(value, fallback) {
  try { return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}

function getCurrentUsername() {
  const profile = parseJson(localStorage.getItem(STORAGE_KEYS.USER_PROFILE), null);
  return profile?.username || localStorage.getItem('username') || 'unknown-user';
}

function hasTeacherCourseAccess() {
  const profile = parseJson(localStorage.getItem(STORAGE_KEYS.USER_PROFILE), null);
  return profile?.is_teacher === true;
}

function normalizeCourse(course) {
  return {
    id: course.id,
    name: course.name,
    description: course.description,
    joinCode: course.join_code,
    creatorUsername: course.creator_username,
    members: Array.isArray(course.members) ? course.members : [],
    createdAt: course.created_at,
  };
}

function normalizeSectionTitle(raw) {
  const cleaned = String(raw || '').replace(/\s+/g, ' ').trim();
  return cleaned || DEFAULT_SECTION_TITLE;
}

function normalizeSection(section) {
  return {
    id: section.id,
    courseId: section.course_id,
    title: normalizeSectionTitle(section.title),
    displayOrder: Number(section.display_order || 0),
    createdBy: section.created_by || '',
    componentCount: Number(section.component_count || 0),
    createdAt: section.created_at || '',
    updatedAt: section.updated_at || '',
  };
}

function normalizeMember(member) {
  const username = String(member?.username || '');
  return {
    username,
    isCreator: Boolean(member?.is_creator),
    isTeacher: Boolean(member?.is_teacher),
    score: Number(member?.score || 0),
  };
}

function normalizeSubmission(submission) {
  return {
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
  };
}

function decodeDescriptionWithSection(rawDescription) {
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
}

function encodeDescriptionWithSection(sectionTitle, description, responsesEnabled = true) {
  const normalizedSection = normalizeSectionTitle(sectionTitle);
  const normalizedDescription = String(description || '').trim();
  const encodedResponses = responsesEnabled ? '1' : '0';
  return `${SECTION_MARKER_START}${normalizedSection}${SECTION_MARKER_END}${RESPONSES_MARKER_START}${encodedResponses}${RESPONSES_MARKER_END}\n${normalizedDescription}`;
}

function normalizeComponent(component) {
  const parsed = decodeDescriptionWithSection(component.description || '');
  const itemType = component.item_type || 'lesson';
  const files = Array.isArray(component?.files)
    ? component.files.map((file) => ({
      id: Number(file?.id || 0),
      fileName: String(file?.file_name || 'component-file'),
      fileDownloadPath: String(file?.file_download_path || ''),
      fileSize: Number(file?.file_size || 0),
      createdAt: file?.created_at || '',
    }))
    : [];
  const fallbackFiles = files.length ? files : (
    component?.has_file && component?.file_download_path
      ? [{
        id: 0,
        fileName: String(component?.file_name || 'component-file'),
        fileDownloadPath: String(component?.file_download_path || ''),
        fileSize: 0,
        createdAt: component?.updated_at || component?.created_at || '',
      }]
      : []
  );
  const firstFile = fallbackFiles[0] || null;
  return {
    id: component.id,
    courseId: component.course_id,
    sectionTitle: parsed.sectionTitle,
    itemType,
    title: component.title || '',
    description: parsed.description,
    responsesEnabled: typeof component.responses_enabled === 'boolean'
      ? component.responses_enabled
      : (parsed.responsesEnabled ?? defaultResponsesEnabledForType(itemType)),
    resourceUrl: component.resource_url || '',
    dueAt: component.due_at || '',
    displayOrder: Number(component.display_order || 0),
    createdBy: component.created_by || '',
    hasFile: Boolean(fallbackFiles.length),
    fileName: firstFile?.fileName || '',
    fileDownloadPath: firstFile?.fileDownloadPath || '',
    files: fallbackFiles,
    createdAt: component.created_at || '',
  };
}

function getDueDateMeta(value) {
  if (!value) return { hasDeadline: false, isClosed: false, label: '' };
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return { hasDeadline: false, isClosed: false, label: '' };
  return {
    hasDeadline: true,
    isClosed: Date.now() > parsed.getTime(),
    label: `Due ${parsed.toLocaleString()}`,
  };
}

function formatDateTime(value, fallback = 'Recently') {
  if (!value) return fallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleString();
}

function formatFileSize(value) {
  const size = Number(value || 0);
  if (!Number.isFinite(size) || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function toDateTimeLocalInput(isoDate) {
  if (!isoDate) return '';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';
  const local = new Date(parsed.getTime() - parsed.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function isValidUploadForType(file, type) {
  if (!file) return false;
  const fileName = (file.name || '').toLowerCase();
  const mimeType = (file.type || '').toLowerCase();
  if (type === 'video') return mimeType.startsWith('video/') || VIDEO_ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext));
  if (type === 'pdf') return mimeType === 'application/pdf' || fileName.endsWith('.pdf');
  if (type === 'quiz' || type === 'exam') {
    return (
      mimeType.startsWith('text/')
      || mimeType === 'application/pdf'
      || mimeType === 'application/msword'
      || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      || mimeType === 'application/vnd.ms-powerpoint'
      || mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
      || mimeType === 'application/rtf'
      || mimeType === 'application/json'
      || mimeType === 'text/csv'
      || mimeType === 'application/csv'
      || DOC_ALLOWED_EXTENSIONS.some((ext) => fileName.endsWith(ext))
    );
  }
  return false;
}

function maxUploadBytesForType(type) {
  if (type === 'video') return MAX_VIDEO_FILE_SIZE_BYTES;
  if (type === 'pdf') return MAX_PDF_FILE_SIZE_BYTES;
  if (type === 'quiz' || type === 'exam') return MAX_COMPONENT_DOC_FILE_SIZE_BYTES;
  return null;
}

function appendTeacherUsernameQuery(path, teacherUsername) {
  const normalizedPath = String(path || '').trim();
  const normalizedTeacher = String(teacherUsername || '').trim();
  if (!normalizedPath || !normalizedTeacher) return normalizedPath;
  const separator = normalizedPath.includes('?') ? '&' : '?';
  return `${normalizedPath}${separator}teacher_username=${encodeURIComponent(normalizedTeacher)}`;
}

export default function TeacherCourses({ isAdminMode = false }) {
  const navigate = useNavigate();
  const params = useParams();
  const selectedTeacherUsername = isAdminMode ? String(params.teacherUsername || '').trim() : '';
  const currentUsername = isAdminMode ? selectedTeacherUsername : getCurrentUsername();
  const [isTeacher, setIsTeacher] = useState(() => (isAdminMode ? Boolean(selectedTeacherUsername) : hasTeacherCourseAccess()));
  const buildTeacherCoursesApiPath = useCallback((path) => (
    isAdminMode
      ? appendTeacherUsernameQuery(path, selectedTeacherUsername)
      : path
  ), [isAdminMode, selectedTeacherUsername]);

  const [isLoading, setIsLoading] = useState(true);
  const [courses, setCourses] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCourseId, setActiveCourseId] = useState('');
  const [courseComponentsMap, setCourseComponentsMap] = useState({});
  const [courseSectionsMap, setCourseSectionsMap] = useState({});
  const [isComponentsLoading, setIsComponentsLoading] = useState(false);
  const [isSectionsLoading, setIsSectionsLoading] = useState(false);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isCourseEditModalOpen, setIsCourseEditModalOpen] = useState(false);
  const [courseName, setCourseName] = useState('');
  const [courseDescription, setCourseDescription] = useState('');
  const [coursePassword, setCoursePassword] = useState('');
  const [editingCourseName, setEditingCourseName] = useState('');
  const [editingCourseDescription, setEditingCourseDescription] = useState('');
  const [isUpdatingCourseMeta, setIsUpdatingCourseMeta] = useState(false);
  const [deletingCourseId, setDeletingCourseId] = useState(null);
  const [deletingComponentId, setDeletingComponentId] = useState(null);

  const [isComposerModalOpen, setIsComposerModalOpen] = useState(false);
  const [composerMode, setComposerMode] = useState('create');
  const [editingComponentId, setEditingComponentId] = useState(null);
  const [drafts, setDrafts] = useState([createDraft()]);
  const [isSubmittingComposer, setIsSubmittingComposer] = useState(false);
  const [isSectionModalOpen, setIsSectionModalOpen] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionInsertIndex, setNewSectionInsertIndex] = useState('end');
  const [isSectionSubmitting, setIsSectionSubmitting] = useState(false);
  const [sectionActionId, setSectionActionId] = useState(null);
  const [componentActionId, setComponentActionId] = useState(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentCoursePassword, setCurrentCoursePassword] = useState('');
  const [newCoursePassword, setNewCoursePassword] = useState('');
  const [confirmCoursePassword, setConfirmCoursePassword] = useState('');
  const [isUpdatingCoursePassword, setIsUpdatingCoursePassword] = useState(false);
  const [isMembersModalOpen, setIsMembersModalOpen] = useState(false);
  const [courseMembers, setCourseMembers] = useState([]);
  const [isMembersLoading, setIsMembersLoading] = useState(false);
  const [memberActionUsername, setMemberActionUsername] = useState('');
  const [isSubmissionsModalOpen, setIsSubmissionsModalOpen] = useState(false);
  const [isSubmissionsLoading, setIsSubmissionsLoading] = useState(false);
  const [submissionsTargetComponent, setSubmissionsTargetComponent] = useState(null);
  const [componentSubmissions, setComponentSubmissions] = useState([]);
  const [submissionGradeDrafts, setSubmissionGradeDrafts] = useState({});
  const [submissionAppealResponseDrafts, setSubmissionAppealResponseDrafts] = useState({});
  const [submissionActionMap, setSubmissionActionMap] = useState({});

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  useEffect(() => {
    if (isAdminMode) {
      setIsTeacher(Boolean(selectedTeacherUsername));
      return;
    }

    let mounted = true;
    const syncTeacherAccess = async () => {
      try {
        const profile = await fetchInstance('/api/user/profile');
        if (!mounted) return;
        localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
        setIsTeacher(profile?.is_teacher === true);
      } catch {
        if (!mounted) return;
        setIsTeacher(false);
      }
    };

    syncTeacherAccess();
    return () => {
      mounted = false;
    };
  }, [isAdminMode, selectedTeacherUsername]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mediaQuery = window.matchMedia(`(max-width: ${SIDEBAR_BREAKPOINT}px)`);
    const syncMode = (isCompact) => {
      setIsCompactViewport(isCompact);
      setIsSidebarOpen(!isCompact);
    };
    syncMode(mediaQuery.matches);
    const handleChange = (event) => syncMode(event.matches);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    mediaQuery.addListener(handleChange);
    return () => mediaQuery.removeListener(handleChange);
  }, []);

  useEffect(() => {
    if (!isTeacher || (isAdminMode && !selectedTeacherUsername)) {
      setCourses([]);
      setActiveCourseId('');
      setCourseComponentsMap({});
      setCourseSectionsMap({});
      setIsLoading(false);
      return undefined;
    }

    setIsLoading(true);
    let mounted = true;
    const loadMyCourses = async () => {
      try {
        const data = await fetchInstance(buildTeacherCoursesApiPath('/api/teacher-courses/mine'));
        if (!mounted) return;
        const normalized = Array.isArray(data) ? data.map(normalizeCourse) : [];
        setCourses(normalized);
        setActiveCourseId((prev) => prev || normalized[0]?.id || '');
      } catch {
        if (!mounted) return;
        setError('Unable to load teacher courses right now.');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    loadMyCourses();
    return () => { mounted = false; };
  }, [isTeacher, isAdminMode, selectedTeacherUsername, buildTeacherCoursesApiPath]);

  const filteredCourses = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return courses;
    return courses.filter((course) => (`${course.name || ''} ${course.description || ''} ${course.joinCode || ''}`).toLowerCase().includes(keyword));
  }, [courses, searchQuery]);

  const activeCourse = useMemo(() => courses.find((course) => course.id === activeCourseId), [courses, activeCourseId]);
  const canManageActiveCourse = Boolean(activeCourse && (isAdminMode || activeCourse.creatorUsername === currentUsername));

  const activeCourseComponents = useMemo(() => {
    if (!activeCourse?.id) return [];
    const list = courseComponentsMap[activeCourse.id] || [];
    return [...list].sort((a, b) => {
      const orderDelta = (a.displayOrder || 0) - (b.displayOrder || 0);
      if (orderDelta !== 0) return orderDelta;
      return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
    });
  }, [activeCourse, courseComponentsMap]);

  const activeCourseSections = useMemo(() => {
    if (!activeCourse?.id) return [];
    const list = courseSectionsMap[activeCourse.id] || [];
    return [...list].sort((a, b) => {
      const orderDelta = (a.displayOrder || 0) - (b.displayOrder || 0);
      if (orderDelta !== 0) return orderDelta;
      return a.id - b.id;
    });
  }, [activeCourse, courseSectionsMap]);

  const sectionsForRender = useMemo(() => {
    const componentMap = new Map();
    activeCourseComponents.forEach((item) => {
      const key = normalizeSectionTitle(item.sectionTitle).toLowerCase();
      if (!componentMap.has(key)) componentMap.set(key, []);
      componentMap.get(key).push(item);
    });
    return activeCourseSections.map((section) => ({
      ...section,
      items: componentMap.get(section.title.toLowerCase()) || [],
    }));
  }, [activeCourseComponents, activeCourseSections]);

  const sectionTitleOptions = useMemo(() => activeCourseSections.map((section) => section.title), [activeCourseSections]);

  const [expandedSections, setExpandedSections] = useState({});

  const totalStudents = useMemo(() => courses.reduce((acc, course) => acc + Math.max((course.members || []).length - 1, 0), 0), [courses]);

  useEffect(() => {
    if (!activeCourse?.id || !isTeacher) return;
    let mounted = true;
    const loadCourseComponents = async () => {
      setIsComponentsLoading(true);
      try {
        const items = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components`));
        if (!mounted) return;
        const normalized = Array.isArray(items) ? items.map(normalizeComponent) : [];
        setCourseComponentsMap((prev) => ({ ...prev, [activeCourse.id]: normalized }));
      } catch (err) {
        if (!mounted) return;
        setCourseComponentsMap((prev) => ({ ...prev, [activeCourse.id]: [] }));
        setError(String(err?.body?.detail || 'Unable to load course components.'));
      } finally {
        if (mounted) setIsComponentsLoading(false);
      }
    };
    loadCourseComponents();
    return () => { mounted = false; };
  }, [activeCourse?.id, isTeacher, isAdminMode, selectedTeacherUsername, buildTeacherCoursesApiPath]);

  useEffect(() => {
    if (!activeCourse?.id || !isTeacher) return;
    let mounted = true;
    const loadCourseSections = async () => {
      setIsSectionsLoading(true);
      try {
        const items = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections`));
        if (!mounted) return;
        const normalized = Array.isArray(items) ? items.map(normalizeSection) : [];
        setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: normalized }));
      } catch (err) {
        if (!mounted) return;
        setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: [] }));
        setError(String(err?.body?.detail || 'Unable to load course sections.'));
      } finally {
        if (mounted) setIsSectionsLoading(false);
      }
    };
    loadCourseSections();
    return () => { mounted = false; };
  }, [activeCourse?.id, isTeacher, isAdminMode, selectedTeacherUsername, buildTeacherCoursesApiPath]);

  useEffect(() => {
    setExpandedSections((prev) => {
      const next = {};
      sectionsForRender.forEach((section, index) => {
        next[section.title] = prev[section.title] ?? index === 0;
      });
      return next;
    });
  }, [sectionsForRender, activeCourse?.id]);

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

  const toggleSection = (sectionTitle) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionTitle]: !prev[sectionTitle],
    }));
  };

  const closeComposerModal = () => {
    setIsComposerModalOpen(false);
    setEditingComponentId(null);
    setIsSubmittingComposer(false);
    setDrafts([createDraft('lesson', sectionTitleOptions[0] || DEFAULT_SECTION_TITLE)]);
  };

  const openCreateComposer = (preferredSectionTitle = '') => {
    if (!activeCourse?.id) {
      setFlash('Please select a course first.', 'error');
      return;
    }
    const resolvedSectionTitle = normalizeSectionTitle(preferredSectionTitle || sectionTitleOptions[0] || DEFAULT_SECTION_TITLE);
    setComposerMode('create');
    setEditingComponentId(null);
    setDrafts([createDraft('lesson', resolvedSectionTitle)]);
    setIsComposerModalOpen(true);
  };

  const openCreateComposerForSection = (sectionTitle) => {
    openCreateComposer(sectionTitle);
  };

  const openEditComposer = (component) => {
    if (!component?.id) return;
    if (component.createdBy !== currentUsername) {
      setFlash('Only the component creator can edit this item.', 'error');
      return;
    }
    const editDraft = {
      ...createDraft(component.itemType),
      itemType: component.itemType,
      sectionTitle: component.sectionTitle || DEFAULT_SECTION_TITLE,
      title: component.title || '',
      description: component.description || '',
      resourceUrl: component.resourceUrl || '',
      dueAt: toDateTimeLocalInput(component.dueAt),
      responsesEnabled: Boolean(component.responsesEnabled),
      existingFiles: Array.isArray(component.files) ? component.files : [],
      removeExistingFileIds: [],
    };
    setComposerMode('edit');
    setEditingComponentId(component.id);
    setDrafts([editDraft]);
    setIsComposerModalOpen(true);
  };

  const updateDraft = (localId, updater) => setDrafts((prev) => prev.map((d) => (d.localId === localId ? updater(d) : d)));

  const handleDraftTypeChange = (localId, nextType) => {
    const nextConfig = COMPONENT_TYPE_CONFIG[nextType] || COMPONENT_TYPE_CONFIG.lesson;
    updateDraft(localId, (draft) => ({
      ...draft,
      itemType: nextType,
      responsesEnabled: defaultResponsesEnabledForType(nextType),
      resourceUrl: nextConfig.showResourceUrl ? draft.resourceUrl : '',
      dueAt: nextConfig.requiresDeadline ? draft.dueAt : '',
      files: [],
      fileInputKey: draft.fileInputKey + 1,
      removeExistingFileIds: [],
    }));
  };

  const handleAddDraftRow = () => {
    if (drafts.length >= MAX_DRAFT_ITEMS) {
      setFlash(`You can add up to ${MAX_DRAFT_ITEMS} items in one submission.`, 'error');
      return;
    }
    setDrafts((prev) => [...prev, createDraft('lesson', prev[prev.length - 1]?.sectionTitle || sectionTitleOptions[0] || DEFAULT_SECTION_TITLE)]);
  };

  const closeSectionModal = () => {
    setIsSectionModalOpen(false);
    setNewSectionTitle('');
    setNewSectionInsertIndex('end');
  };

  const openSectionModal = () => {
    if (!activeCourse?.id) {
      setFlash('Please select a course first.', 'error');
      return;
    }
    setIsSectionModalOpen(true);
    setNewSectionInsertIndex('end');
  };

  const handleCreateSection = async (event) => {
    event.preventDefault();
    if (!activeCourse?.id) return;

    if (!newSectionTitle.trim()) {
      setFlash('Section title is required.', 'error');
      return;
    }

    setIsSectionSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const insertIndex = newSectionInsertIndex === 'end' ? null : Number(newSectionInsertIndex);
      const rows = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections`),
        'POST',
        { title: normalizeSectionTitle(newSectionTitle), insert_index: Number.isInteger(insertIndex) ? insertIndex : null }
      );
      const normalized = Array.isArray(rows) ? rows.map(normalizeSection) : [];
      setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: normalized }));
      const createdTitle = normalizeSectionTitle(newSectionTitle);
      setExpandedSections((prev) => ({ ...prev, [createdTitle]: true }));
      closeSectionModal();
      setFlash('Section added successfully.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to create section.'), 'error');
    } finally {
      setIsSectionSubmitting(false);
    }
  };

  const pushSectionOrder = async (orderedRows) => {
    if (!activeCourse?.id) return;
    const orderedIds = orderedRows.map((row) => row.id);
    const rows = await fetchInstance(
      buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections/reorder`),
      'PUT',
      { ordered_section_ids: orderedIds }
    );
    const normalized = Array.isArray(rows) ? rows.map(normalizeSection) : [];
    setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: normalized }));
  };

  const handleMoveSection = async (sectionId, direction) => {
    if (!activeCourse?.id) return;
    const current = [...activeCourseSections];
    const index = current.findIndex((row) => row.id === sectionId);
    if (index < 0) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= current.length) return;
    const [moved] = current.splice(index, 1);
    current.splice(targetIndex, 0, moved);

    setSectionActionId(sectionId);
    setError('');
    setSuccess('');
    try {
      await pushSectionOrder(current);
      setFlash('Section order updated.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to reorder sections.'), 'error');
    } finally {
      setSectionActionId(null);
    }
  };

  const pushComponentOrder = async (orderedRows) => {
    if (!activeCourse?.id) return;
    const orderedIds = orderedRows.map((row) => row.id);
    const rows = await fetchInstance(
      buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/reorder`),
      'PUT',
      { ordered_component_ids: orderedIds }
    );
    const normalized = Array.isArray(rows) ? rows.map(normalizeComponent) : [];
    setCourseComponentsMap((prev) => ({ ...prev, [activeCourse.id]: normalized }));
  };

  const handleMoveComponent = async (section, componentId, direction) => {
    if (!activeCourse?.id || !section?.title || !componentId) return;
    const orderedAll = [...activeCourseComponents];
    if (orderedAll.length < 2) return;

    const sectionKey = normalizeSectionTitle(section.title).toLowerCase();
    const sectionItems = orderedAll.filter((item) => normalizeSectionTitle(item.sectionTitle).toLowerCase() === sectionKey);
    const sectionIndex = sectionItems.findIndex((item) => item.id === componentId);
    if (sectionIndex < 0) return;

    const targetSectionIndex = direction === 'up' ? sectionIndex - 1 : sectionIndex + 1;
    if (targetSectionIndex < 0 || targetSectionIndex >= sectionItems.length) return;

    const currentItem = sectionItems[sectionIndex];
    const targetItem = sectionItems[targetSectionIndex];
    if (!currentItem || !targetItem) return;

    if (currentItem.createdBy !== currentUsername || targetItem.createdBy !== currentUsername) {
      setFlash('Only the component creator can reorder this item.', 'error');
      return;
    }

    const orderedIds = orderedAll.map((item) => item.id);
    const sectionGlobalPositions = [];
    orderedAll.forEach((item, index) => {
      if (normalizeSectionTitle(item.sectionTitle).toLowerCase() === sectionKey) {
        sectionGlobalPositions.push(index);
      }
    });
    const sourcePos = sectionGlobalPositions[sectionIndex];
    const targetPos = sectionGlobalPositions[targetSectionIndex];
    if (!Number.isInteger(sourcePos) || !Number.isInteger(targetPos)) return;
    const sourceId = orderedIds[sourcePos];
    orderedIds[sourcePos] = orderedIds[targetPos];
    orderedIds[targetPos] = sourceId;

    const byId = new Map(orderedAll.map((item) => [item.id, item]));
    const reorderedRows = orderedIds.map((id) => byId.get(id)).filter(Boolean);
    if (reorderedRows.length !== orderedAll.length) return;

    setComponentActionId(componentId);
    setError('');
    setSuccess('');
    try {
      await pushComponentOrder(reorderedRows);
      setFlash('Component order updated.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to reorder components.'), 'error');
    } finally {
      setComponentActionId(null);
    }
  };

  const handleRenameSection = async (section) => {
    if (!activeCourse?.id || !section?.id) return;
    if (section.createdBy !== currentUsername) {
      setFlash('Only the section creator can rename this section.', 'error');
      return;
    }
    const nextTitleRaw = window.prompt('Rename section', section.title);
    if (nextTitleRaw === null) return;
    const nextTitle = normalizeSectionTitle(nextTitleRaw);
    if (!nextTitle) {
      setFlash('Section title is required.', 'error');
      return;
    }

    setSectionActionId(section.id);
    setError('');
    setSuccess('');
    try {
      const updated = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections/${section.id}`),
        'PUT',
        { title: nextTitle }
      );
      const normalizedUpdated = normalizeSection(updated);
      setCourseSectionsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).map((row) => (row.id === section.id ? normalizedUpdated : row)),
      }));
      setCourseComponentsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).map((item) => (
          item.sectionTitle.toLowerCase() === section.title.toLowerCase()
            ? { ...item, sectionTitle: normalizedUpdated.title }
            : item
        )),
      }));
      setExpandedSections((prev) => {
        const next = { ...prev };
        const oldState = prev[section.title];
        delete next[section.title];
        next[normalizedUpdated.title] = oldState ?? true;
        return next;
      });
      setFlash('Section renamed.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to rename section.'), 'error');
    } finally {
      setSectionActionId(null);
    }
  };

  const handleDeleteSection = async (section) => {
    if (!activeCourse?.id || !section?.id) return;
    if (section.createdBy !== currentUsername) {
      setFlash('Only the section creator can delete this section.', 'error');
      return;
    }
    const confirmed = window.confirm(`Delete section "${section.title}" with all its components?`);
    if (!confirmed) return;

    setSectionActionId(section.id);
    setError('');
    setSuccess('');
    try {
      const result = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections/${section.id}`), 'DELETE');
      const deletedIds = Array.isArray(result?.deleted_component_ids) ? result.deleted_component_ids : [];
      setCourseSectionsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).filter((row) => row.id !== section.id),
      }));
      setCourseComponentsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).filter((item) => !deletedIds.includes(item.id)),
      }));
      setExpandedSections((prev) => {
        const next = { ...prev };
        delete next[section.title];
        return next;
      });
      setFlash('Section and its components were deleted.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to delete section.'), 'error');
    } finally {
      setSectionActionId(null);
    }
  };

  const buildFormDataFromDraft = (draft, { isEdit = false } = {}) => {
    const config = COMPONENT_TYPE_CONFIG[draft.itemType] || COMPONENT_TYPE_CONFIG.lesson;
    const sectionTitle = normalizeSectionTitle(draft.sectionTitle);
    const title = draft.title.trim();
    const description = draft.description.trim();
    const resourceUrl = draft.resourceUrl.trim();

    if (!title) throw new Error('Each component requires a title.');

    let dueAtIso = null;
    if (config.requiresDeadline) {
      if (!draft.dueAt) throw new Error(`Deadline is required for ${draft.itemType}.`);
      const parsedDueAt = new Date(draft.dueAt);
      if (Number.isNaN(parsedDueAt.getTime())) throw new Error('Please enter a valid deadline.');
      dueAtIso = parsedDueAt.toISOString();
    }

    const selectedFiles = Array.isArray(draft.files) ? draft.files : [];
    const existingFiles = Array.isArray(draft.existingFiles) ? draft.existingFiles : [];
    const removeExistingFileIds = Array.isArray(draft.removeExistingFileIds) ? draft.removeExistingFileIds : [];
    const remainingExistingCount = existingFiles.filter((file) => !removeExistingFileIds.includes(file.id)).length;
    if (config.upload?.maxFiles && selectedFiles.length > config.upload.maxFiles) {
      throw new Error(`Maximum ${config.upload.maxFiles} files are allowed for ${draft.itemType}.`);
    }
    if (config.upload?.required && selectedFiles.length === 0 && remainingExistingCount === 0) {
      throw new Error(`Please upload a file for ${draft.itemType}.`);
    }
    if (config.upload?.maxFiles && (selectedFiles.length + remainingExistingCount) > config.upload.maxFiles) {
      throw new Error(`Maximum ${config.upload.maxFiles} files are allowed for ${draft.itemType}.`);
    }
    if (config.upload && selectedFiles.length > 0) {
      const maxBytes = maxUploadBytesForType(draft.itemType);
      for (const pickedFile of selectedFiles) {
        if (!isValidUploadForType(pickedFile, draft.itemType)) {
          throw new Error(`Invalid file format for ${draft.itemType}.`);
        }
        if (maxBytes && pickedFile.size > maxBytes) {
          const limitMb = draft.itemType === 'video' ? 200 : 20;
          throw new Error(`Each ${draft.itemType.toUpperCase()} file must be <= ${limitMb}MB.`);
        }
      }
    }

    const formData = new FormData();
    formData.append('item_type', draft.itemType);
    formData.append('title', title);
    formData.append('description', encodeDescriptionWithSection(sectionTitle, description, draft.responsesEnabled));
    formData.append('responses_enabled', draft.responsesEnabled ? 'true' : 'false');
    if (config.showResourceUrl && resourceUrl) formData.append('resource_url', resourceUrl);
    if (dueAtIso) formData.append('due_at', dueAtIso);
    if (isEdit) {
      formData.append('remove_file', (!config.upload && existingFiles.length > 0) || (config.upload && remainingExistingCount === 0 && existingFiles.length > 0) ? 'true' : 'false');
      if (removeExistingFileIds.length > 0) {
        formData.append('remove_file_ids', JSON.stringify(removeExistingFileIds));
      }
    }
    selectedFiles.forEach((pickedFile) => formData.append('files', pickedFile));
    return formData;
  };

  const handleSubmitComposer = async (event) => {
    event.preventDefault();
    if (!activeCourse?.id) return;

    setError('');
    setSuccess('');
    setIsSubmittingComposer(true);

    try {
      if (composerMode === 'create') {
        const createPdfCount = drafts.filter((draft) => draft.itemType === 'pdf').length;
        if (createPdfCount > MAX_PDF_FILES) {
          throw new Error(`You can upload up to ${MAX_PDF_FILES} PDF files.`);
        }

        const existingPdfCount = activeCourseComponents.filter((item) => item.itemType === 'pdf').length;
        if (existingPdfCount + createPdfCount > MAX_PDF_FILES) {
          throw new Error(`This course can contain up to ${MAX_PDF_FILES} PDF files in total.`);
        }

        const createdRows = [];
        for (const draft of drafts) {
          const formData = buildFormDataFromDraft(draft, { isEdit: false });
          const created = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components`), 'POST', formData);
          createdRows.push(normalizeComponent(created));
        }
        setCourseComponentsMap((prev) => ({ ...prev, [activeCourse.id]: [...(prev[activeCourse.id] || []), ...createdRows] }));
        const sections = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections`));
        setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: Array.isArray(sections) ? sections.map(normalizeSection) : [] }));
        closeComposerModal();
        setFlash(`${createdRows.length} component(s) created successfully.`);
        return;
      }

      if (!editingComponentId) throw new Error('No component selected for editing.');

      const updated = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/${editingComponentId}`),
        'PUT',
        buildFormDataFromDraft(drafts[0], { isEdit: true })
      );

      const normalized = normalizeComponent(updated);
      setCourseComponentsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).map((item) => (item.id === editingComponentId ? normalized : item)),
      }));
      const sections = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections`));
      setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: Array.isArray(sections) ? sections.map(normalizeSection) : [] }));
      closeComposerModal();
      setFlash('Component updated successfully.');
    } catch (err) {
      const message = err?.body?.detail || err?.message || (composerMode === 'create' ? 'Unable to create component(s).' : 'Unable to update component.');
      setFlash(String(message), 'error');
    } finally {
      setIsSubmittingComposer(false);
    }
  };

  const openCreateModal = () => {
    if (!isTeacher) {
      setFlash(
        isAdminMode
          ? 'Select a teacher first to manage courses in admin mode.'
          : 'Only teacher-approved users can create courses.',
        'error'
      );
      return;
    }
    setIsCreateModalOpen(true);
  };

  const openCourseEditModal = () => {
    if (!activeCourse?.id) {
      setFlash('Please select a course first.', 'error');
      return;
    }
    if (!canManageActiveCourse) {
      setFlash('Only the course creator can edit course details.', 'error');
      return;
    }
    setEditingCourseName(activeCourse.name || '');
    setEditingCourseDescription(activeCourse.description || '');
    setIsCourseEditModalOpen(true);
  };

  const closeCourseEditModal = () => {
    setIsCourseEditModalOpen(false);
    setEditingCourseName('');
    setEditingCourseDescription('');
    setIsUpdatingCourseMeta(false);
  };

  const handleUpdateCourseMeta = async (event) => {
    event.preventDefault();
    if (!activeCourse?.id) return;
    if (!canManageActiveCourse) {
      setFlash('Only the course creator can edit course details.', 'error');
      return;
    }
    const name = editingCourseName.trim();
    const description = editingCourseDescription.trim();
    if (!name || !description) {
      setFlash('Course name and description are required.', 'error');
      return;
    }

    setIsUpdatingCourseMeta(true);
    setError('');
    setSuccess('');
    try {
      const updated = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}`),
        'PUT',
        { name, description }
      );
      const normalized = normalizeCourse(updated);
      setCourses((prev) => prev.map((item) => (item.id === normalized.id ? normalized : item)));
      closeCourseEditModal();
      setFlash('Course details updated.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to update course details.'), 'error');
    } finally {
      setIsUpdatingCourseMeta(false);
    }
  };

  const closePasswordModal = () => {
    setIsPasswordModalOpen(false);
    setCurrentCoursePassword('');
    setNewCoursePassword('');
    setConfirmCoursePassword('');
    setIsUpdatingCoursePassword(false);
  };

  const openPasswordModal = () => {
    if (!activeCourse?.id) {
      setFlash('Please select a course first.', 'error');
      return;
    }
    if (!canManageActiveCourse) {
      setFlash('Only the course creator can change password.', 'error');
      return;
    }
    setIsPasswordModalOpen(true);
  };

  const handleUpdateCoursePassword = async (event) => {
    event.preventDefault();
    if (!activeCourse?.id || !canManageActiveCourse) return;
    const oldPassword = currentCoursePassword.trim();
    const nextPassword = newCoursePassword.trim();
    const confirmPassword = confirmCoursePassword.trim();

    if (!oldPassword || !nextPassword || !confirmPassword) {
      setFlash('Please fill all password fields.', 'error');
      return;
    }
    if (nextPassword.length < 4) {
      setFlash('New password must be at least 4 characters.', 'error');
      return;
    }
    if (nextPassword !== confirmPassword) {
      setFlash('New password and confirm password do not match.', 'error');
      return;
    }

    setIsUpdatingCoursePassword(true);
    setError('');
    setSuccess('');
    try {
      await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/password`),
        'PUT',
        { old_password: oldPassword, new_password: nextPassword }
      );
      closePasswordModal();
      setFlash('Course password updated successfully.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to update course password.'), 'error');
    } finally {
      setIsUpdatingCoursePassword(false);
    }
  };

  const loadCourseMembers = async (courseId) => {
    const rows = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${courseId}/members`));
    if (!Array.isArray(rows)) return [];
    return rows
      .map(normalizeMember)
      .sort((a, b) => a.username.localeCompare(b.username, undefined, { sensitivity: 'base' }));
  };

  const closeMembersModal = () => {
    setIsMembersModalOpen(false);
    setIsMembersLoading(false);
    setMemberActionUsername('');
  };

  const openMembersModal = async () => {
    if (!activeCourse?.id) {
      setFlash('Please select a course first.', 'error');
      return;
    }
    setIsMembersModalOpen(true);
    setIsMembersLoading(true);
    setError('');
    setSuccess('');
    try {
      const members = await loadCourseMembers(activeCourse.id);
      setCourseMembers(members);
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to load members.'), 'error');
    } finally {
      setIsMembersLoading(false);
    }
  };

  const handleRemoveMember = async (memberUsername) => {
    if (!activeCourse?.id || !memberUsername) return;
    const confirmed = window.confirm(`Remove "${memberUsername}" from this course?`);
    if (!confirmed) return;

    setMemberActionUsername(memberUsername);
    setError('');
    setSuccess('');
    try {
      await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/members/${encodeURIComponent(memberUsername)}`),
        'DELETE'
      );
      setCourseMembers((prev) => prev.filter((member) => member.username.toLowerCase() !== memberUsername.toLowerCase()));
      setCourses((prev) => prev.map((course) => (
        course.id === activeCourse.id
          ? { ...course, members: (course.members || []).filter((name) => String(name).toLowerCase() !== memberUsername.toLowerCase()) }
          : course
      )));
      setFlash('Member removed from the course.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to remove member.'), 'error');
    } finally {
      setMemberActionUsername('');
    }
  };

  const handleMessageMember = (memberUsername) => {
    setFlash(`Messaging for ${memberUsername} will be enabled soon.`);
  };

  const handleDownloadProtectedFile = async (filePath, fallbackFilename) => {
    if (!filePath) return;
    try {
      await downloadWithAuth(buildTeacherCoursesApiPath(filePath), fallbackFilename || 'download-file');
    } catch (err) {
      setFlash(String(err?.message || 'Unable to download file.'), 'error');
    }
  };

  const closeSubmissionsModal = () => {
    setIsSubmissionsModalOpen(false);
    setIsSubmissionsLoading(false);
    setSubmissionsTargetComponent(null);
    setComponentSubmissions([]);
    setSubmissionGradeDrafts({});
    setSubmissionAppealResponseDrafts({});
    setSubmissionActionMap({});
  };

  const openSubmissionsModal = async (component) => {
    if (!activeCourse?.id || !component?.id) return;
    setIsSubmissionsModalOpen(true);
    setIsSubmissionsLoading(true);
    setSubmissionsTargetComponent(component);
    setComponentSubmissions([]);
    setError('');
    setSuccess('');
    try {
      const rows = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/${component.id}/submissions`));
      const normalizedRows = Array.isArray(rows) ? rows.map(normalizeSubmission) : [];
      setComponentSubmissions(normalizedRows);
      setSubmissionGradeDrafts(
        normalizedRows.reduce((acc, row) => {
          acc[row.id] = {
            score: typeof row.gradeScore === 'number' ? String(row.gradeScore) : '',
            feedback: row.gradeFeedback || '',
          };
          return acc;
        }, {})
      );
      setSubmissionAppealResponseDrafts(
        normalizedRows.reduce((acc, row) => {
          acc[row.id] = row.appealResponse || '';
          return acc;
        }, {})
      );
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to load component submissions.'), 'error');
    } finally {
      setIsSubmissionsLoading(false);
    }
  };

  const setSubmissionActionLoading = (submissionId, actionKey, isLoading) => {
    const token = `${submissionId}:${actionKey}`;
    setSubmissionActionMap((prev) => ({ ...prev, [token]: isLoading }));
  };

  const isSubmissionActionLoading = (submissionId, actionKey) => Boolean(submissionActionMap[`${submissionId}:${actionKey}`]);

  const handleUpdateSubmissionGrade = async (submission) => {
    if (!activeCourse?.id || !submissionsTargetComponent?.id || !submission?.id) return;
    const draft = submissionGradeDrafts[submission.id] || { score: '', feedback: '' };
    const parsedScore = Number(draft.score);
    if (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100) {
      setFlash('Grade must be a number between 0 and 100.', 'error');
      return;
    }

    setSubmissionActionLoading(submission.id, 'grade', true);
    setError('');
    setSuccess('');
    try {
      const updated = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/${submissionsTargetComponent.id}/submissions/${submission.id}/grade`),
        'PUT',
        {
          score: Math.round(parsedScore),
          feedback: draft.feedback || '',
        }
      );
      const normalized = normalizeSubmission(updated);
      setComponentSubmissions((prev) => prev.map((row) => (row.id === normalized.id ? normalized : row)));
      setFlash('Grade saved.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to save grade.'), 'error');
    } finally {
      setSubmissionActionLoading(submission.id, 'grade', false);
    }
  };

  const handleRespondSubmissionAppeal = async (submission) => {
    if (!activeCourse?.id || !submissionsTargetComponent?.id || !submission?.id) return;
    const responseText = String(submissionAppealResponseDrafts[submission.id] || '').trim();
    if (!responseText) {
      setFlash('Please write an appeal response first.', 'error');
      return;
    }

    setSubmissionActionLoading(submission.id, 'appeal', true);
    setError('');
    setSuccess('');
    try {
      const updated = await fetchInstance(
        buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/${submissionsTargetComponent.id}/submissions/${submission.id}/appeal-response`),
        'PUT',
        {
          response: responseText,
          status: 'resolved',
        }
      );
      const normalized = normalizeSubmission(updated);
      setComponentSubmissions((prev) => prev.map((row) => (row.id === normalized.id ? normalized : row)));
      setFlash('Appeal response saved.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to respond to this appeal.'), 'error');
    } finally {
      setSubmissionActionLoading(submission.id, 'appeal', false);
    }
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setCourseName('');
    setCourseDescription('');
    setCoursePassword('');
  };

  const handleCreateCourse = async (event) => {
    event.preventDefault();
    const name = courseName.trim();
    const description = courseDescription.trim();
    const password = coursePassword.trim();

    if (!name || !description || !password) {
      setFlash('Course name, description, and password are required.', 'error');
      return;
    }
    if (password.length < 4) {
      setFlash('Course password must be at least 4 characters.', 'error');
      return;
    }

    try {
      const created = await fetchInstance(buildTeacherCoursesApiPath('/api/teacher-courses'), 'POST', { name, description, password });
      const normalized = normalizeCourse(created);
      setCourses((prev) => [normalized, ...prev]);
      setCourseComponentsMap((prev) => ({ ...prev, [normalized.id]: [] }));
      setCourseSectionsMap((prev) => ({ ...prev, [normalized.id]: [] }));
      setActiveCourseId(normalized.id);
      closeCreateModal();
      setFlash(`Course created. Unique code: ${normalized.joinCode}`);
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to create course right now.'), 'error');
    }
  };

  const handleDeleteCourse = async (course) => {
    if (!course?.id) return;
    const confirmed = window.confirm(`Delete "${course.name}" for everyone?\n\nThis will remove the course for all users and cannot be undone.`);
    if (!confirmed) return;

    setError('');
    setSuccess('');
    setDeletingCourseId(course.id);

    try {
      await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${course.id}`), 'DELETE');
      setCourses((prev) => {
        const next = prev.filter((item) => item.id !== course.id);
        setActiveCourseId((current) => (current === course.id ? next[0]?.id || '' : current));
        return next;
      });
      setCourseComponentsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setCourseSectionsMap((prev) => {
        const next = { ...prev };
        delete next[course.id];
        return next;
      });
      setFlash('Course deleted for all users.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to delete course right now.'), 'error');
    } finally {
      setDeletingCourseId(null);
    }
  };

  const handleDeleteComponent = async (component) => {
    if (!activeCourse?.id || !component?.id) return;
    if (component.createdBy !== currentUsername) {
      setFlash('Only the component creator can delete this item.', 'error');
      return;
    }

    if (!window.confirm('Delete this component from the course workspace?')) return;

    setDeletingComponentId(component.id);
    try {
      await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/components/${component.id}`), 'DELETE');
      setCourseComponentsMap((prev) => ({
        ...prev,
        [activeCourse.id]: (prev[activeCourse.id] || []).filter((item) => item.id !== component.id),
      }));
      const sections = await fetchInstance(buildTeacherCoursesApiPath(`/api/teacher-courses/${activeCourse.id}/sections`));
      setCourseSectionsMap((prev) => ({ ...prev, [activeCourse.id]: Array.isArray(sections) ? sections.map(normalizeSection) : [] }));
      setFlash('Component deleted.');
    } catch (err) {
      setFlash(String(err?.body?.detail || 'Unable to delete component right now.'), 'error');
    } finally {
      setDeletingComponentId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="tc2-page">
        <div className="tc2-shell">
          <section className="tc2-card tc2-empty-state">
            <h2>Loading</h2>
            <p>Loading teacher courses...</p>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="tc2-page">
      {(error || success) ? (
        <div className="tc2-alert-float-stack" aria-live="polite" aria-atomic="true">
          {error ? (
            <button type="button" className="tc2-alert tc2-alert-error tc2-alert-floating" onClick={() => setError('')}>
              {error}
            </button>
          ) : null}
          {success ? (
            <button type="button" className="tc2-alert tc2-alert-success tc2-alert-floating" onClick={() => setSuccess('')}>
              {success}
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="tc2-shell">
        <header className="tc2-topbar">
          <div className="tc2-topbar-left">
            <button
              type="button"
              className="tc2-home-btn"
              onClick={() => {
                if (isAdminMode) {
                  localStorage.setItem('admin_active_section', 'courses');
                  navigate('/admin');
                  return;
                }
                navigate('/');
              }}
            >
              {isAdminMode ? 'Back To Admin Panel' : 'Back To Home'}
            </button>
            {isCompactViewport ? (
              <button type="button" className="tc2-sidebar-toggle" onClick={() => setIsSidebarOpen((prev) => !prev)}>
                {isSidebarOpen ? 'Hide Courses Panel' : 'Show Courses Panel'}
              </button>
            ) : null}
          </div>

          <div className="tc2-topbar-right">
            <div className="tc2-teacher-badge">
              <strong>
                {currentUsername}
                {isTeacher && !isAdminMode ? <span className="tc2-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
              </strong>
              <span>
                {isAdminMode
                  ? 'Admin Mode: managing courses with teacher permissions'
                  : (isTeacher ? 'Teacher Access Enabled' : 'Teacher Access Required')}
              </span>
            </div>
            <button type="button" className="tc2-create-btn" onClick={openCreateModal}>Create New Course</button>
          </div>
        </header>

        {!isTeacher ? (
          <section className="tc2-card tc2-locked">
            <h2>Access Restricted</h2>
            <p>
              {isAdminMode
                ? 'Select a teacher from Admin > Courses to access this workspace.'
                : 'This section is available only for users approved as teachers by admin.'}
            </p>
          </section>
        ) : (
          <section className="tc2-layout">
            <aside className={`tc2-left-col ${isCompactViewport && !isSidebarOpen ? 'tc2-hidden' : ''}`}>
              <div className="tc2-card tc2-sidebar-block">
                <h3>Courses Overview</h3>
                <div className="tc2-stats-grid">
                  <div><span>Total Courses</span><strong>{courses.length}</strong></div>
                  <div><span>Total Students</span><strong>{totalStudents}</strong></div>
                  <div><span>Search Results</span><strong>{filteredCourses.length}</strong></div>
                </div>
              </div>

              <div className="tc2-card tc2-sidebar-block">
                <h3>{isAdminMode ? 'Search Teacher Courses' : 'Search My Courses'}</h3>
                <input className="tc2-input" type="text" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search by name, description, or code" />
              </div>

              <div className="tc2-card tc2-sidebar-block tc2-course-list-wrap">
                <h3>{isAdminMode ? `${selectedTeacherUsername}'s Courses` : 'My Courses'}</h3>
                {filteredCourses.length === 0 ? <p className="tc2-muted">No course found.</p> : (
                  <div className="tc2-course-list">
                    {filteredCourses.map((course) => (
                      <button key={course.id} type="button" className={`tc2-course-item ${activeCourseId === course.id ? 'active' : ''}`} onClick={() => { setActiveCourseId(course.id); if (isCompactViewport) setIsSidebarOpen(false); }}>
                        <strong>{course.name}</strong>
                        <p>{course.description}</p>
                        <span>Code: {course.joinCode}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </aside>

            <main className="tc2-main-col">
              {!activeCourse ? (
                <div className="tc2-card tc2-empty-state">
                  <h2>Select a Course</h2>
                  <p>Pick one course from the courses panel to manage it.</p>
                </div>
              ) : (
                <div className="tc2-card tc2-main-course">
                    <div className="tc2-main-head">
                      <div>
                        <h2>{activeCourse.name}</h2>
                        <p>{activeCourse.description}</p>
                      </div>
                      <div className="tc2-main-actions">
                        <div className="tc2-course-head-actions">
                          <button type="button" className="tc2-edit-btn tc2-course-edit-btn" onClick={openCourseEditModal} disabled={!canManageActiveCourse}>Edit Course Details</button>
                          <button type="button" className="tc2-danger-btn tc2-course-delete-btn" onClick={() => handleDeleteCourse(activeCourse)} disabled={!canManageActiveCourse || deletingCourseId === activeCourse.id}>
                            {deletingCourseId === activeCourse.id ? 'Deleting...' : 'Delete Course'}
                          </button>
                        </div>
                        <div className="tc2-code-box"><span>Course Code</span><strong>{activeCourse.joinCode}</strong></div>
                      </div>
                    </div>

                  <div className="tc2-info-grid">
                    <button type="button" className="tc2-info-card tc2-info-card-clickable" onClick={openPasswordModal}>
                      <span>Password</span>
                      <strong>Stored securely</strong>
                    </button>
                    <div className="tc2-info-card"><span>Created At</span><strong>{new Date(activeCourse.createdAt).toLocaleString()}</strong></div>
                    <button type="button" className="tc2-info-card tc2-info-card-clickable" onClick={openMembersModal}>
                      <span>Members</span>
                      <strong>{(activeCourse.members || []).length}</strong>
                    </button>
                  </div>

                  <div className="tc2-workspace">
                    <div className="tc2-workspace-head">
                      <div>
                        <h3>Components</h3>
                        <p>Create clear section headings and add components inside each section.</p>
                      </div>
                      <div className="tc2-workspace-actions">
                        <button type="button" className="tc2-secondary-btn tc2-add-section-btn" onClick={openSectionModal}>Add Section</button>
                      </div>
                    </div>

                    <div className="tc2-component-list">
                      {isComponentsLoading || isSectionsLoading ? <p className="tc2-muted">Loading course workspace...</p> : sectionsForRender.length === 0 ? <p className="tc2-muted">No sections yet. Click "Add Section" to create your first section.</p> : (
                        <div className="tc2-sections-wrap">
                          {sectionsForRender.map((section, sectionIndex) => {
                            const isOpen = expandedSections[section.title] ?? sectionIndex === 0;
                            const canManageSection = section.createdBy === currentUsername;
                            return (
                              <section key={section.id} className="tc2-section-card">
                                <div className={`tc2-section-head ${isOpen ? 'is-open' : ''}`}>
                                  <button
                                    type="button"
                                    className="tc2-section-toggle"
                                    onClick={() => toggleSection(section.title)}
                                  >
                                    <div className="tc2-section-head-text">
                                      <h4>{section.title}</h4>
                                      <span>{section.items.length} component(s)</span>
                                    </div>
                                    <span className="tc2-section-arrow">{isOpen ? '-' : '+'}</span>
                                  </button>
                                  <div className="tc2-section-actions">
                                    <button
                                      type="button"
                                      className="tc2-secondary-btn tc2-inline-move-btn"
                                      onClick={() => handleMoveSection(section.id, 'up')}
                                      disabled={!canManageSection || sectionIndex === 0 || sectionActionId === section.id}
                                      title="Move section up"
                                    >
                                      Up
                                    </button>
                                    <button
                                      type="button"
                                      className="tc2-secondary-btn tc2-inline-move-btn"
                                      onClick={() => handleMoveSection(section.id, 'down')}
                                      disabled={!canManageSection || sectionIndex === sectionsForRender.length - 1 || sectionActionId === section.id}
                                      title="Move section down"
                                    >
                                      Down
                                    </button>
                                    <button
                                      type="button"
                                      className="tc2-secondary-btn tc2-inline-add-component"
                                      onClick={() => openCreateComposerForSection(section.title)}
                                    >
                                      Add Component
                                    </button>
                                    <button
                                      type="button"
                                      className="tc2-edit-btn"
                                      onClick={() => handleRenameSection(section)}
                                      disabled={!canManageSection || sectionActionId === section.id}
                                    >
                                      Rename
                                    </button>
                                    <button
                                      type="button"
                                      className="tc2-remove-component-btn"
                                      onClick={() => handleDeleteSection(section)}
                                      disabled={!canManageSection || sectionActionId === section.id}
                                    >
                                      Delete Section
                                    </button>
                                  </div>
                                </div>
                                {!canManageSection ? <p className="tc2-section-permission-note">Only the section creator can reorder, rename, or delete this section.</p> : null}

                                {isOpen ? (
                                  <div className="tc2-section-body">
                                    {section.items.length === 0 ? (
                                      <div className="tc2-empty-section">
                                        <p>No components in this section yet.</p>
                                        <button
                                          type="button"
                                          className="tc2-add-component-btn"
                                          onClick={() => openCreateComposerForSection(section.title)}
                                        >
                                          Add First Component
                                        </button>
                                      </div>
                                    ) : section.items.map((component, index) => {
                                      const canManage = component.createdBy === currentUsername;
                                      const canReviewSubmissions = canManageActiveCourse;
                                      const dueMeta = getDueDateMeta(component.dueAt);
                                      const hasComponentFiles = Array.isArray(component.files) && component.files.length > 0;
                                      const hasFootMeta = Boolean(component.resourceUrl || hasComponentFiles || dueMeta.hasDeadline);
                                      return (
                                        <article key={component.id} className="tc2-component-card">
                                          <div className="tc2-component-meta">
                                            <span className={`tc2-type-pill tc2-type-${component.itemType}`}>
                                              {COMPONENT_TYPE_LABELS[component.itemType] || component.itemType}
                                            </span>
                                            <span className="tc2-component-order">Item {index + 1}</span>
                                          </div>
                                          <h4>{component.title}</h4>
                                          {component.description ? <p>{component.description}</p> : <p className="tc2-muted">No description provided.</p>}
                                          {hasFootMeta ? (
                                            <div className="tc2-component-foot">
                                              {component.resourceUrl ? (
                                                <a href={component.resourceUrl} target="_blank" rel="noreferrer noopener" className="tc2-resource-link">Open Resource</a>
                                              ) : null}
                                              {!component.resourceUrl && hasComponentFiles ? component.files.map((file) => (
                                                <button
                                                  key={`${component.id}-${file.id}-${file.fileName}`}
                                                  type="button"
                                                  className="tc2-resource-link tc2-link-btn"
                                                  onClick={() => handleDownloadProtectedFile(file.fileDownloadPath, file.fileName || 'component-file')}
                                                >
                                                  {file.fileName} {file.fileSize ? `(${formatFileSize(file.fileSize)})` : ''}
                                                </button>
                                              )) : null}
                                              {dueMeta.hasDeadline ? (
                                                <span className={`tc2-deadline-label ${dueMeta.isClosed ? 'is-closed' : ''}`}>
                                                  {dueMeta.isClosed ? 'Closed' : dueMeta.label}
                                                </span>
                                              ) : null}
                                            </div>
                                          ) : null}
                                          {canManage || canReviewSubmissions ? (
                                            <div className="tc2-component-actions">
                                              {canManage ? (
                                                <button
                                                  type="button"
                                                  className="tc2-secondary-btn tc2-inline-move-btn"
                                                  onClick={() => handleMoveComponent(section, component.id, 'up')}
                                                  disabled={index === 0 || componentActionId !== null}
                                                  title="Move component up"
                                                >
                                                  Up
                                                </button>
                                              ) : null}
                                              {canManage ? (
                                                <button
                                                  type="button"
                                                  className="tc2-secondary-btn tc2-inline-move-btn"
                                                  onClick={() => handleMoveComponent(section, component.id, 'down')}
                                                  disabled={index === section.items.length - 1 || componentActionId !== null}
                                                  title="Move component down"
                                                >
                                                  Down
                                                </button>
                                              ) : null}
                                              {canReviewSubmissions ? (
                                                <button type="button" className="tc2-secondary-btn" onClick={() => openSubmissionsModal(component)}>
                                                  Submissions
                                                </button>
                                              ) : null}
                                              {canManage ? (
                                                <button type="button" className="tc2-edit-btn" onClick={() => openEditComposer(component)}>Edit</button>
                                              ) : null}
                                              {canManage ? (
                                                <button type="button" className="tc2-remove-component-btn" onClick={() => handleDeleteComponent(component)} disabled={deletingComponentId === component.id}>
                                                  {deletingComponentId === component.id ? 'Removing...' : 'Remove'}
                                                </button>
                                              ) : null}
                                            </div>
                                          ) : <p className="tc2-muted">Only the creator can reorder, edit, or remove this item.</p>}
                                        </article>
                                      );
                                    })}
                                  </div>
                                ) : null}
                              </section>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </main>
          </section>
        )}
      </div>

      {isCreateModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeCreateModal}>
          <div className="tc2-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Create New Course</h3>
              <button type="button" className="tc2-close-btn" onClick={closeCreateModal}>Close</button>
            </div>
            <form className="tc2-modal-form" onSubmit={handleCreateCourse}>
              <label>
                Course Name
                <input className="tc2-input" type="text" value={courseName} onChange={(event) => setCourseName(event.target.value)} placeholder="e.g. Control Systems 1" />
              </label>
              <label>
                Course Description
                <textarea className="tc2-textarea" rows={4} value={courseDescription} onChange={(event) => setCourseDescription(event.target.value)} placeholder="Write a clear description for students" />
              </label>
              <label>
                Course Password
                <input className="tc2-input" type="password" value={coursePassword} onChange={(event) => setCoursePassword(event.target.value)} placeholder="Minimum 4 characters" />
              </label>
              <button className="tc2-submit-btn" type="submit">Create Course And Generate Code</button>
            </form>
          </div>
        </div>
      ) : null}

      {isCourseEditModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeCourseEditModal}>
          <div className="tc2-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Edit Course Details</h3>
              <button type="button" className="tc2-close-btn" onClick={closeCourseEditModal}>Close</button>
            </div>
            <form className="tc2-modal-form" onSubmit={handleUpdateCourseMeta}>
              <label>
                Course Name
                <input className="tc2-input" type="text" value={editingCourseName} onChange={(event) => setEditingCourseName(event.target.value)} />
              </label>
              <label>
                Course Description
                <textarea className="tc2-textarea" rows={4} value={editingCourseDescription} onChange={(event) => setEditingCourseDescription(event.target.value)} />
              </label>
              <button className="tc2-submit-btn" type="submit" disabled={isUpdatingCourseMeta}>
                {isUpdatingCourseMeta ? 'Saving...' : 'Save Course Details'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {isPasswordModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closePasswordModal}>
          <div className="tc2-modal tc2-themed-modal tc2-password-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Change Course Password</h3>
              <button type="button" className="tc2-close-btn" onClick={closePasswordModal}>Close</button>
            </div>
            <form className="tc2-modal-form" onSubmit={handleUpdateCoursePassword}>
              <label>
                Current Password
                <input className="tc2-input" type="password" value={currentCoursePassword} onChange={(event) => setCurrentCoursePassword(event.target.value)} />
              </label>
              <label>
                New Password
                <input className="tc2-input" type="password" value={newCoursePassword} onChange={(event) => setNewCoursePassword(event.target.value)} />
              </label>
              <label>
                Confirm New Password
                <input className="tc2-input" type="password" value={confirmCoursePassword} onChange={(event) => setConfirmCoursePassword(event.target.value)} />
              </label>
              <button className="tc2-submit-btn" type="submit" disabled={isUpdatingCoursePassword}>
                {isUpdatingCoursePassword ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {isMembersModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeMembersModal}>
          <div className="tc2-modal tc2-themed-modal tc2-members-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Course Members</h3>
              <button type="button" className="tc2-close-btn" onClick={closeMembersModal}>Close</button>
            </div>

            {isMembersLoading ? <p className="tc2-muted">Loading members...</p> : courseMembers.length === 0 ? <p className="tc2-muted">No members found.</p> : (
              <div className="tc2-members-list">
                {courseMembers.map((member) => (
                  <div key={member.username} className="tc2-member-row">
                    <div className="tc2-member-main">
                      <UserAvatarCircle username={member.username} size={36} className="tc2-member-avatar" />
                      <div className="tc2-member-meta">
                        <div className="tc2-member-title">
                          <strong>
                            {member.username}
                            {member.isTeacher ? <span className="tc2-teacher-check" title="Teacher" aria-label="Teacher" /> : null}
                          </strong>
                          {member.isCreator ? <span className="tc2-member-owner-pill">Owner</span> : null}
                        </div>
                        <span className="tc2-member-score">Score: {member.score}</span>
                      </div>
                    </div>
                    <div className="tc2-member-actions">
                      <button type="button" className="tc2-secondary-btn" onClick={() => handleMessageMember(member.username)}>Message</button>
                      <button
                        type="button"
                        className="tc2-remove-component-btn"
                        onClick={() => handleRemoveMember(member.username)}
                        disabled={member.isCreator || memberActionUsername === member.username}
                      >
                        {memberActionUsername === member.username ? 'Removing...' : 'Remove'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {isSubmissionsModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeSubmissionsModal}>
          <div className="tc2-modal tc2-submissions-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Submissions: {submissionsTargetComponent?.title || 'Component'}</h3>
              <button type="button" className="tc2-close-btn" onClick={closeSubmissionsModal}>Close</button>
            </div>

            {isSubmissionsLoading ? <p className="tc2-muted">Loading submissions...</p> : componentSubmissions.length === 0 ? (
              <p className="tc2-muted">No submissions yet.</p>
            ) : (
              <div className="tc2-submissions-list">
                {componentSubmissions.map((submission) => (
                  <article key={submission.id} className="tc2-submission-row">
                    <div className="tc2-submission-row-head">
                      <strong>{submission.submittedBy}</strong>
                      <span>{formatDateTime(submission.updatedAt, 'Recently')}</span>
                    </div>
                    {submission.answerText ? <p>{submission.answerText}</p> : null}
                    {submission.files?.length ? (
                      <div className="tc2-submission-files">
                        {submission.files.map((file) => (
                          <button
                            key={`${submission.id}-${file.id}`}
                            type="button"
                            className="tc2-resource-link tc2-link-btn"
                            onClick={() => handleDownloadProtectedFile(file.fileDownloadPath, file.fileName || 'submission-file')}
                          >
                            {file.fileName} {file.fileSize ? `(${formatFileSize(file.fileSize)})` : ''}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <div className="tc2-submission-grade-box">
                      <label>
                        Grade (0-100)
                        <input
                          className="tc2-input"
                          type="number"
                          min="0"
                          max="100"
                          value={submissionGradeDrafts[submission.id]?.score ?? ''}
                          onChange={(event) => setSubmissionGradeDrafts((prev) => ({
                            ...prev,
                            [submission.id]: {
                              score: event.target.value,
                              feedback: prev[submission.id]?.feedback ?? '',
                            },
                          }))}
                        />
                      </label>
                      <label className="tc2-field-wide">
                        Feedback (optional)
                        <textarea
                          className="tc2-textarea"
                          rows={2}
                          value={submissionGradeDrafts[submission.id]?.feedback ?? ''}
                          onChange={(event) => setSubmissionGradeDrafts((prev) => ({
                            ...prev,
                            [submission.id]: {
                              score: prev[submission.id]?.score ?? '',
                              feedback: event.target.value,
                            },
                          }))}
                        />
                      </label>
                      <div className="tc2-submission-actions">
                        <button type="button" className="tc2-secondary-btn" onClick={() => handleUpdateSubmissionGrade(submission)} disabled={isSubmissionActionLoading(submission.id, 'grade')}>
                          {isSubmissionActionLoading(submission.id, 'grade') ? 'Saving...' : 'Save Grade'}
                        </button>
                      </div>
                    </div>

                    {submission.appealText ? (
                      <div className="tc2-appeal-box">
                        <strong>Student Appeal ({submission.appealStatus || 'pending'})</strong>
                        <p>{submission.appealText}</p>
                        <label>
                          Response
                          <textarea
                            className="tc2-textarea"
                            rows={2}
                            value={submissionAppealResponseDrafts[submission.id] ?? ''}
                            onChange={(event) => setSubmissionAppealResponseDrafts((prev) => ({ ...prev, [submission.id]: event.target.value }))}
                          />
                        </label>
                        <div className="tc2-submission-actions">
                          <button type="button" className="tc2-secondary-btn" onClick={() => handleRespondSubmissionAppeal(submission)} disabled={isSubmissionActionLoading(submission.id, 'appeal')}>
                            {isSubmissionActionLoading(submission.id, 'appeal') ? 'Saving...' : 'Send Response'}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {isSectionModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeSectionModal}>
          <div className="tc2-modal tc2-section-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>Add Section</h3>
              <button type="button" className="tc2-close-btn" onClick={closeSectionModal}>Close</button>
            </div>
            <form className="tc2-modal-form" onSubmit={handleCreateSection}>
              <label>
                Section Title
                <input
                  className="tc2-input"
                  type="text"
                  value={newSectionTitle}
                  onChange={(event) => setNewSectionTitle(event.target.value)}
                  placeholder="e.g. Week 1 - Introduction"
                />
              </label>
              <label>
                Position
                <select className="tc2-select" value={newSectionInsertIndex} onChange={(event) => setNewSectionInsertIndex(event.target.value)}>
                  <option value="end">At the end</option>
                  {activeCourseSections.map((section, index) => (
                    <option key={section.id} value={String(index)}>
                      Before: {section.title}
                    </option>
                  ))}
                </select>
              </label>
              <button className="tc2-submit-btn" type="submit" disabled={isSectionSubmitting}>
                {isSectionSubmitting ? 'Creating...' : 'Create Section'}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      {isComposerModalOpen ? (
        <div className="tc2-modal-overlay" onClick={closeComposerModal}>
          <div className="tc2-modal tc2-composer-modal" onClick={(event) => event.stopPropagation()}>
            <div className="tc2-modal-head">
              <h3>{composerMode === 'create' ? 'Add Component(s)' : 'Edit Component'}</h3>
              <button type="button" className="tc2-close-btn" onClick={closeComposerModal}>Close</button>
            </div>

            <form className="tc2-composer-form" onSubmit={handleSubmitComposer}>
              {drafts.map((draft, index) => {
                const config = COMPONENT_TYPE_CONFIG[draft.itemType] || COMPONENT_TYPE_CONFIG.lesson;
                return (
                  <section key={draft.localId} className="tc2-composer-block">
                    <div className="tc2-composer-block-head">
                      <strong>{composerMode === 'create' ? `Item ${index + 1}` : 'Component'}</strong>
                      {composerMode === 'create' && drafts.length > 1 ? (
                        <button
                          type="button"
                          className="tc2-inline-danger"
                          onClick={() => setDrafts((prev) => (prev.length > 1 ? prev.filter((d) => d.localId !== draft.localId) : prev))}
                        >
                          Remove Item
                        </button>
                      ) : null}
                    </div>

                    <div className="tc2-component-form-grid">
                      <label>
                        Section Title
                        <input
                          className="tc2-input"
                          type="text"
                          value={draft.sectionTitle}
                          readOnly
                        />
                      </label>

                      <label>
                        Component Type
                        <select className="tc2-select" value={draft.itemType} onChange={(event) => handleDraftTypeChange(draft.localId, event.target.value)}>
                          {COMPONENT_TYPE_OPTIONS.map((option) => (<option key={option.value} value={option.value}>{option.label}</option>))}
                        </select>
                      </label>

                      <div className="tc2-field-wide tc2-toggle-card">
                        <div className="tc2-toggle-copy">
                          <strong>Student Responses</strong>
                          <span>Allow students to submit and edit responses for this item.</span>
                        </div>
                        <label className="tc2-switch">
                          <input
                            type="checkbox"
                            checked={draft.responsesEnabled}
                            onChange={(event) => updateDraft(draft.localId, (prev) => ({ ...prev, responsesEnabled: event.target.checked }))}
                          />
                          <span className="tc2-switch-slider" />
                        </label>
                      </div>

                      <label>
                        Title
                        <input className="tc2-input" type="text" value={draft.title} onChange={(event) => updateDraft(draft.localId, (prev) => ({ ...prev, title: event.target.value }))} placeholder="e.g. Week 2 Assignment" />
                      </label>

                      <label className="tc2-field-wide">
                        Description
                        <textarea className="tc2-textarea" rows={3} value={draft.description} onChange={(event) => updateDraft(draft.localId, (prev) => ({ ...prev, description: event.target.value }))} placeholder={config.descriptionPlaceholder} />
                      </label>

                      {config.showResourceUrl ? (
                        <label>
                          Resource URL (optional)
                          <input className="tc2-input" type="url" value={draft.resourceUrl} onChange={(event) => updateDraft(draft.localId, (prev) => ({ ...prev, resourceUrl: event.target.value }))} placeholder="https://..." />
                        </label>
                      ) : null}

                      {config.requiresDeadline ? (
                        <label>
                          Deadline
                          <input className="tc2-input" type="datetime-local" value={draft.dueAt} onChange={(event) => updateDraft(draft.localId, (prev) => ({ ...prev, dueAt: event.target.value }))} />
                        </label>
                      ) : null}

                      {config.upload ? (
                        <label className="tc2-field-wide">
                          Upload File
                          <input
                            key={draft.fileInputKey}
                            className="tc2-input tc2-file-input"
                            type="file"
                            accept={config.upload.accept}
                            multiple={draft.itemType === 'quiz' || draft.itemType === 'exam'}
                            onChange={(event) => updateDraft(draft.localId, (prev) => ({
                              ...prev,
                              files: Array.from(event.target.files || []),
                            }))}
                          />
                          <small className="tc2-file-hint">{config.upload.hint}</small>
                          {Array.isArray(draft.files) && draft.files.length > 0 ? (
                            <div className="tc2-selected-files-list">
                              {draft.files.map((pickedFile, fileIndex) => (
                                <div key={`${pickedFile.name}-${fileIndex}`} className="tc2-file-row">
                                  <span>{pickedFile.name} ({formatFileSize(pickedFile.size)})</span>
                                  <button
                                    type="button"
                                    className="tc2-file-remove-chip"
                                    onClick={() => updateDraft(draft.localId, (prev) => ({
                                      ...prev,
                                      files: (prev.files || []).filter((_, idx) => idx !== fileIndex),
                                    }))}
                                    aria-label={`Remove ${pickedFile.name}`}
                                    title={`Remove ${pickedFile.name}`}
                                  >
                                    x
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : null}
                          {composerMode === 'edit' && Array.isArray(draft.existingFiles) && draft.existingFiles.length > 0 ? (
                            <div className="tc2-existing-file-row">
                              <span>Current file(s)</span>
                              {(draft.existingFiles || []).map((existingFile) => {
                                const isRemoved = (draft.removeExistingFileIds || []).includes(existingFile.id);
                                return (
                                  <div key={`existing-${existingFile.id}-${existingFile.fileName}`} className={`tc2-file-row ${isRemoved ? 'is-removed' : ''}`}>
                                    <button
                                      type="button"
                                      className="tc2-link-btn"
                                      onClick={() => handleDownloadProtectedFile(existingFile.fileDownloadPath, existingFile.fileName || 'component-file')}
                                    >
                                      {existingFile.fileName} {existingFile.fileSize ? `(${formatFileSize(existingFile.fileSize)})` : ''}
                                    </button>
                                    {isRemoved ? (
                                      <button
                                        type="button"
                                        className="tc2-file-undo-chip"
                                        onClick={() => updateDraft(draft.localId, (prev) => ({
                                          ...prev,
                                          removeExistingFileIds: (prev.removeExistingFileIds || []).filter((id) => id !== existingFile.id),
                                        }))}
                                      >
                                        Undo
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="tc2-file-remove-chip"
                                        onClick={() => updateDraft(draft.localId, (prev) => ({
                                          ...prev,
                                          removeExistingFileIds: Array.from(new Set([...(prev.removeExistingFileIds || []), existingFile.id])),
                                        }))}
                                        aria-label={`Remove ${existingFile.fileName}`}
                                        title={`Remove ${existingFile.fileName}`}
                                      >
                                        x
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </label>
                      ) : null}
                    </div>
                  </section>
                );
              })}

              <div className="tc2-composer-actions">
                {composerMode === 'create' ? (
                  <button
                    type="button"
                    className="tc2-secondary-btn"
                    onClick={handleAddDraftRow}
                    disabled={drafts.length >= MAX_DRAFT_ITEMS}
                  >
                    + Add Another Item ({drafts.length}/{MAX_DRAFT_ITEMS})
                  </button>
                ) : null}
                <button className="tc2-submit-btn" type="submit" disabled={isSubmittingComposer}>
                  {isSubmittingComposer ? (composerMode === 'create' ? 'Creating...' : 'Saving...') : composerMode === 'create' ? 'Create Component(s)' : 'Save Changes'}
                </button>
              </div>

            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}


