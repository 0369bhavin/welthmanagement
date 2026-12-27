import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AppHeader, AppSidebar } from './SettingsLayout'

const categories = [
  { label: 'All Wealth', value: 'all' },
  { label: 'Financial', value: 'financial' },
  { label: 'Business', value: 'business' },
  { label: 'Insurance', value: 'insurance' },
]

const articleTags = ['personalfinance', 'investing', 'business', 'insurance']
const articleCacheTtl = 5 * 60 * 1000
let articleCache = null

function getFreshArticleCache() {
  return articleCache && Date.now() - articleCache.fetchedAt < articleCacheTtl
    ? articleCache
    : null
}

function decodeHtml(value = '') {
  const element = document.createElement('textarea')
  element.innerHTML = value
  return element.value
}

function plainText(value = '') {
  const element = document.createElement('div')
  element.innerHTML = value
  return decodeHtml(element.textContent || '')
    .replace(/\s+/g, ' ')
    .trim()
}

function getArticleCategories(post) {
  return post.tag_list || []
}

function getArticleImage(post) {
  return post.cover_image || post.social_image || ''
}

function formatArticleDate(date) {
  const parsedDate = new Date(date)
  if (Number.isNaN(parsedDate.getTime())) return ''
  return parsedDate.toLocaleDateString('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function isInCategory(post, category) {
  if (category === 'all') return true
  const tags = getArticleCategories(post).map((tag) => tag.toLowerCase())
  if (category === 'financial') {
    return tags.some((tag) => ['personalfinance', 'investing', 'finance'].includes(tag))
  }
  return tags.includes(category)
}

export default function Knowledge() {
  const location = useLocation()
  const [posts, setPosts] = useState(() => getFreshArticleCache()?.posts || [])
  const [activeCategory, setActiveCategory] = useState('all')
  const [loading, setLoading] = useState(() => !getFreshArticleCache())
  const [error, setError] = useState('')
  const [failedTags, setFailedTags] = useState([])
  const [retryCount, setRetryCount] = useState(0)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [articleSearch, setArticleSearch] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    if (getFreshArticleCache()) {
      return () => controller.abort()
    }

    Promise.allSettled(articleTags.map(async (tag) => {
      const response = await fetch(
        `https://dev.to/api/articles?tag=${encodeURIComponent(tag)}&per_page=12`,
        { signal: controller.signal },
      )
      if (!response.ok) {
        throw new Error(`DEV.to returned ${response.status} for the ${tag} feed.`)
      }
      const data = await response.json()
      if (!Array.isArray(data)) {
        throw new Error(`DEV.to returned an unexpected response for the ${tag} feed.`)
      }
      return { tag, articles: data }
    }))
      .then((results) => {
        if (controller.signal.aborted) return
        const successfulFeeds = results.filter((result) => result.status === 'fulfilled')
        const failedFeeds = results.flatMap((result, index) =>
          result.status === 'rejected'
            ? [{ tag: articleTags[index], reason: result.reason }]
            : [],
        )
        const uniquePosts = new Map()
        successfulFeeds.forEach(({ value }) => {
          value.articles.forEach((article) => {
            uniquePosts.set(article.id, article)
          })
        })

        if (!successfulFeeds.length) {
          throw new Error('Unable to load articles from DEV.to. Check your internet connection and try again.')
        }
        setPosts([...uniquePosts.values()])
        if (failedFeeds.length) {
          console.error('Some DEV.to article feeds failed:', failedFeeds)
          setFailedTags(failedFeeds.map(({ tag }) => tag))
        } else {
          articleCache = {
            posts: [...uniquePosts.values()],
            fetchedAt: Date.now(),
          }
        }
      })
      .catch((fetchError) => {
        if (fetchError.name !== 'AbortError') {
          console.error('Unable to load Knowledge articles:', fetchError)
          setError(fetchError.message || 'Unable to load articles from DEV.to.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [retryCount])

  const visiblePosts = useMemo(
    () => posts.filter((post) => {
      if (!isInCategory(post, activeCategory)) return false
      if (!articleSearch.trim()) return true
      const search = articleSearch.trim().toLowerCase()
      return `${post.title || ''} ${post.description || ''} ${post.tag_list?.join(' ') || ''}`
        .toLowerCase()
        .includes(search)
    }),
    [posts, activeCategory, articleSearch],
  )
  const popularPosts = useMemo(() => {
    const sortedPosts = [...posts].sort((first, second) => {
      const firstPopularity = Number(first.public_reactions_count || 0) + Number(first.comments_count || 0)
      const secondPopularity = Number(second.public_reactions_count || 0) + Number(second.comments_count || 0)
      if (firstPopularity !== secondPopularity) return secondPopularity - firstPopularity
      const firstDate = new Date(first.published_timestamp || first.published_at || first.created_at).getTime() || 0
      const secondDate = new Date(second.published_timestamp || second.published_at || second.created_at).getTime() || 0
      return secondDate - firstDate
    })
    return sortedPosts.slice(0, 5)
  }, [posts])
  return (
    <div className="min-h-screen bg-[#f7f8fc] text-[#252a4a]">
      <AppHeader onMenuClick={() => setMobileMenuOpen(true)} />

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close navigation" onClick={() => setMobileMenuOpen(false)} className="absolute inset-0 bg-black/40" />
          <div className="relative h-full w-56 shadow-2xl">
            <AppSidebar
              activePath={location.pathname}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 lg:block">
          <AppSidebar activePath={location.pathname} />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-10 lg:py-9">
          <div className="mx-auto w-full max-w-6xl">
            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(280px,0.9fr)]">
            <section className="overflow-hidden rounded-xl border border-[#eceef5] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.04)]">
              <nav aria-label="Knowledge categories" className="flex flex-col gap-2 border-b border-[#edf0f6] px-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="flex gap-5 overflow-x-auto">
                {categories.map((category) => (
                  <button
                    key={category.value}
                    type="button"
                    aria-pressed={activeCategory === category.value}
                    onClick={() => setActiveCategory(category.value)}
                    className={`shrink-0 border-b-2 py-3 text-xs ${
                      activeCategory === category.value
                        ? 'border-[#526cff] font-semibold text-[#4059e8]'
                        : 'border-transparent text-[#596383] hover:text-[#4059e8]'
                    }`}
                  >
                    {category.label}
                  </button>
                ))}
                </div>
                <label className="mb-2 flex h-9 shrink-0 items-center gap-2 rounded-full bg-[#f5f6fb] px-3 text-xs text-[#596383] sm:my-2 sm:w-48">
                  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-4-4" />
                  </svg>
                  <input
                    aria-label="Search articles"
                    value={articleSearch}
                    onChange={(event) => setArticleSearch(event.target.value)}
                    placeholder="Search articles"
                    className="w-full min-w-0 bg-transparent outline-none placeholder:text-[#596383]"
                  />
                </label>
              </nav>

              {loading ? (
                <div role="status" className="space-y-4 p-5">
                  {[0, 1, 2, 3].map((item) => (
                    <div key={item} className="flex animate-pulse gap-4">
                      <div className="h-24 w-28 shrink-0 rounded bg-[#eef1f7]" />
                      <div className="flex-1 space-y-3 py-2">
                        <div className="h-3 w-3/4 rounded bg-[#eef1f7]" />
                        <div className="h-3 w-full rounded bg-[#eef1f7]" />
                        <div className="h-3 w-1/2 rounded bg-[#eef1f7]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div role="alert" className="p-6 text-center">
                  <h1 className="text-sm font-semibold text-[#353b61]">Knowledge articles unavailable</h1>
                  <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-[#596383]">{error}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setLoading(true)
                      setError('')
                      setFailedTags([])
                      setRetryCount((count) => count + 1)
                    }}
                    className="mt-4 rounded-md bg-[#4059e8] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Try again
                  </button>
                </div>
              ) : visiblePosts.length ? (
                <div className="divide-y divide-[#f1f3f8] px-4 sm:px-5">
                  {failedTags.length > 0 && (
                    <p role="status" className="py-3 text-[10px] text-[#725400]">
                      Some article categories could not load ({failedTags.join(', ')}). Showing the categories that are available.
                    </p>
                  )}
                  {visiblePosts.map((post) => {
                    const title = plainText(post.title?.rendered || post.title || '')
                    const excerpt = plainText(post.description || post.excerpt?.rendered)
                    const image = getArticleImage(post)
                    const publishedDate = post.published_timestamp || post.published_at || post.created_at
                    return (
                      <a
                        key={post.id}
                        href={post.url || post.canonical_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-start gap-3 py-4 sm:gap-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#526cff]"
                      >
                        {image ? (
                          <img src={image} alt="" loading="lazy" className="h-24 w-28 shrink-0 rounded-sm object-cover sm:h-28 sm:w-36" />
                        ) : (
                          <div aria-hidden="true" className="flex h-24 w-28 shrink-0 items-center justify-center rounded-sm bg-[#eef1f7] text-2xl text-[#aeb5d2] sm:h-28 sm:w-36">W</div>
                        )}
                        <div className="min-w-0 flex-1 py-1">
                          <h2 className="line-clamp-2 text-[11px] font-bold leading-4 text-[#30375e] hover:text-[#4059e8] sm:text-xs">
                            {title}
                          </h2>
                          {excerpt && <p className="mt-1 line-clamp-3 text-xs leading-5 text-[#596383] sm:text-sm">{excerpt}</p>}
                          <time dateTime={publishedDate} className="mt-1 block text-xs text-[#596383]">{formatArticleDate(publishedDate)}</time>
                        </div>
                      </a>
                    )
                  })}
                </div>
              ) : (
                <div className="p-8 text-center">
                  <h2 className="text-sm font-semibold text-[#353b61]">No articles in this category</h2>
                  <p className="mt-2 text-xs text-[#596383]">Try another category to find more articles.</p>
                </div>
              )}
            </section>

            <aside className="rounded-xl border border-[#eceef5] bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-bold text-[#353b61]">MOST POPULAR</h2>
                {posts.some((post) => post.public_reactions_count || post.comments_count) && (
                  <span className="text-xs text-[#596383]">By reactions / comments</span>
                )}
              </div>
              {popularPosts.length ? (
                <div className="space-y-3">
                  {popularPosts.map((post) => {
                    const image = getArticleImage(post)
                    const publishedDate = post.published_timestamp || post.published_at || post.created_at
                    return (
                      <a
                        key={post.id}
                        href={post.url || post.canonical_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex gap-3 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#526cff]"
                      >
                        {image ? (
                          <img src={image} alt="" loading="lazy" className="h-14 w-20 shrink-0 rounded-sm object-cover" />
                        ) : (
                          <div aria-hidden="true" className="flex h-14 w-20 shrink-0 items-center justify-center rounded-sm bg-[#eef1f7] text-[#aeb5d2]">W</div>
                        )}
                        <div className="min-w-0">
                          <h3 className="line-clamp-2 text-xs font-semibold leading-5 text-[#30375e] hover:text-[#4059e8]">
                            {plainText(post.title?.rendered || post.title || '')}
                          </h3>
                          <time dateTime={publishedDate} className="mt-1 block text-xs text-[#596383]">{formatArticleDate(publishedDate)}</time>
                        </div>
                      </a>
                    )
                  })}
                </div>
              ) : !loading && !error ? (
                <p className="py-6 text-center text-xs text-[#596383]">No popular articles yet.</p>
              ) : (
                <p className="py-6 text-center text-xs text-[#596383]">Loading popular articles…</p>
              )}
              {!error && posts.length > 0 && !posts.some((post) => post.public_reactions_count || post.comments_count) && (
                <p className="mt-3 border-t border-[#edf0f6] pt-3 text-xs leading-5 text-[#596383]">
                  No engagement data is available; articles are ordered by publish date.
                </p>
              )}
            </aside>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
