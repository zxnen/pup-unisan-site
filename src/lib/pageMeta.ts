import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

const SITE_NAME = 'PUP Unisan Campus'
const DEFAULT_TITLE = 'Polytechnic University of the Philippines – Unisan Campus'
const DEFAULT_DESCRIPTION =
  "PUP Unisan Campus has served the youth of Unisan, Quezon since 1987, offering accessible, quality higher education rooted in PUP's mission of national development."

type PageMetaInfo = { title: string; description: string }

function metaForPath(pathname: string): PageMetaInfo {
  const exact: Record<string, PageMetaInfo> = {
    '/': { title: DEFAULT_TITLE, description: DEFAULT_DESCRIPTION },
    '/programs': {
      title: `Academic Programs | ${SITE_NAME}`,
      description: 'Explore the academic programs offered at PUP Unisan Campus in Unisan, Quezon.',
    },
    '/announcements': {
      title: `Announcements | ${SITE_NAME}`,
      description: 'Official announcements and updates from PUP Unisan Campus.',
    },
    '/articles': {
      title: `Articles | ${SITE_NAME}`,
      description: 'Articles and stories published by PUP Unisan Campus faculty.',
    },
    '/faculty': {
      title: `Faculty & Staff | ${SITE_NAME}`,
      description: 'Meet the faculty and staff of PUP Unisan Campus.',
    },
    '/students': {
      title: `Students | ${SITE_NAME}`,
      description: 'Guidance for PUP Unisan students on requests, replies, and using this website.',
    },
    '/admission': {
      title: `Admission | ${SITE_NAME}`,
      description: 'Apply or ask about admission to PUP Unisan Campus — no account needed.',
    },
    '/contact': {
      title: `Contact | ${SITE_NAME}`,
      description: 'Contact PUP Unisan Campus, find campus email addresses, and view the campus map.',
    },
    '/privacy': {
      title: `Privacy Policy | ${SITE_NAME}`,
      description: 'How the PUP Unisan Campus website handles your information.',
    },
    '/login': {
      title: `Log in | ${SITE_NAME}`,
      description: 'Staff login for PUP Unisan Campus faculty, managers, and admin.',
    },
    '/onboarding': {
      title: `Set up your account | ${SITE_NAME}`,
      description: 'Finish setting up your PUP Unisan Campus staff account.',
    },
    '/dashboard': {
      title: `Dashboard | ${SITE_NAME}`,
      description: 'PUP Unisan Campus staff dashboard.',
    },
    '/dashboard/account': {
      title: `My account | ${SITE_NAME}`,
      description: 'Your PUP Unisan Campus staff account settings.',
    },
    '/dashboard/profile': {
      title: `My profile | ${SITE_NAME}`,
      description: 'Edit your public faculty profile on the PUP Unisan Campus website.',
    },
    '/dashboard/articles': {
      title: `My articles | ${SITE_NAME}`,
      description: 'Write and manage your articles on the PUP Unisan Campus website.',
    },
    '/dashboard/comments': {
      title: `Comments moderation | ${SITE_NAME}`,
      description: 'Moderate public comments on the PUP Unisan Campus website.',
    },
    '/dashboard/accounts': {
      title: `Manage accounts | ${SITE_NAME}`,
      description: 'Manage staff accounts for the PUP Unisan Campus website.',
    },
    '/dashboard/programs': {
      title: `Manage programs | ${SITE_NAME}`,
      description: 'Manage academic programs on the PUP Unisan Campus website.',
    },
    '/dashboard/announcements': {
      title: `Manage announcements | ${SITE_NAME}`,
      description: 'Manage announcements on the PUP Unisan Campus website.',
    },
    '/dashboard/faculty': {
      title: `Manage faculty | ${SITE_NAME}`,
      description: 'Manage faculty profiles on the PUP Unisan Campus website.',
    },
    '/dashboard/inquiries': {
      title: `Requests | ${SITE_NAME}`,
      description: 'Review and reply to public requests sent to PUP Unisan Campus.',
    },
    '/dashboard/all-articles': {
      title: `All articles | ${SITE_NAME}`,
      description: 'Review all articles on the PUP Unisan Campus website.',
    },
    '/dashboard/settings': {
      title: `Site appearance | ${SITE_NAME}`,
      description: 'Customize the appearance of the PUP Unisan Campus website.',
    },
    '/dashboard/logs': {
      title: `Log review | ${SITE_NAME}`,
      description: 'Review activity logs for the PUP Unisan Campus website.',
    },
  }
  if (exact[pathname]) return exact[pathname]
  if (pathname.startsWith('/programs/')) {
    return {
      title: `Academic Program | ${SITE_NAME}`,
      description: 'Program details for an academic program at PUP Unisan Campus.',
    }
  }
  if (pathname.startsWith('/articles/')) {
    return {
      title: `Article | ${SITE_NAME}`,
      description: 'An article published by PUP Unisan Campus faculty.',
    }
  }
  if (pathname.startsWith('/faculty/')) {
    return {
      title: `Faculty Profile | ${SITE_NAME}`,
      description: 'Faculty profile at PUP Unisan Campus.',
    }
  }
  return {
    title: `Page not found | ${SITE_NAME}`,
    description: 'The page you are looking for could not be found on the PUP Unisan Campus website.',
  }
}

function setMeta(selector: string, attr: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    const match = selector.match(/\[(name|property)="([^"]+)"\]/)
    if (match) el.setAttribute(match[1], match[2])
    document.head.appendChild(el)
  }
  el.setAttribute(attr, value)
}

export function applyPageMeta(title: string, description?: string) {
  document.title = title
  const desc = description?.trim() || DEFAULT_DESCRIPTION
  setMeta('meta[name="description"]', 'content', desc)
  setMeta('meta[property="og:title"]', 'content', title)
  setMeta('meta[property="og:description"]', 'content', desc)
  setMeta('meta[name="twitter:title"]', 'content', title)
  setMeta('meta[name="twitter:description"]', 'content', desc)
}

/** Route-based document title + meta description, mounted once in Layout. */
export function RoutePageMeta() {
  const { pathname } = useLocation()
  useEffect(() => {
    const meta = metaForPath(pathname)
    applyPageMeta(meta.title, meta.description)
  }, [pathname])
  return null
}

/** Detail pages call this once their entity loads, so the tab title and
 *  meta description use the real program / article / faculty name. */
export function usePageTitle(title: string | null | undefined, description?: string | null) {
  useEffect(() => {
    if (!title?.trim()) return
    applyPageMeta(`${title.trim()} | ${SITE_NAME}`, description ?? undefined)
  }, [title, description])
}
