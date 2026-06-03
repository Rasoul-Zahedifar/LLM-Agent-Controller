// frontend/src/components/common/DocumentTitle.jsx
import { useEffect } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { getLearningPathTitle, getPageTitle } from '../../utils/documentTitle';

const DocumentTitle = () => {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    if (pathname === '/learning') {
      document.title = getLearningPathTitle(searchParams.get('lesson'));
      return;
    }
    document.title = getPageTitle(pathname);
  }, [pathname, searchParams]);

  return null;
};

export default DocumentTitle;
