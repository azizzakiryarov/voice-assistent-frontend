import { useEffect, useState } from 'react';

export const PAGES = ['today', 'calendar', 'tasks', 'more', 'habits'];

const readPage = () => {
  const page = window.location.hash.slice(1);
  return PAGES.includes(page) ? page : PAGES[0];
};

// The page is part of the address (#tasks), so the back button, bookmarks and reloading work.
export function usePage() {
  const [page, setPage] = useState(readPage);

  useEffect(() => {
    const showPage = () => {
      setPage(readPage());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', showPage);
    return () => window.removeEventListener('hashchange', showPage);
  }, []);

  return page;
}
