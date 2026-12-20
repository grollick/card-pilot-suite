import { Helmet } from "react-helmet-async";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { articleThumbnail, blogUrl, formatBlogDate, formatReadTime } from "@/lib/blog";
import BlogLayout from "../components/BlogLayout";
import { useBlogArticles } from "../hooks";

const PER_PAGE = 12;
const DESCRIPTION = "Plain tips for local service pros on getting found, winning leads and booking more jobs.";

export default function BlogListPage() {
  const { data, isLoading } = useBlogArticles();
  const [params, setParams] = useSearchParams();
  const articles = data ?? [];
  const pages = Math.max(1, Math.ceil(articles.length / PER_PAGE));
  const page = Math.min(Math.max(parseInt(params.get("page") || "1", 10) || 1, 1), pages);
  const shown = articles.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const goTo = (p: number) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p <= 1) next.delete("page");
      else next.set("page", String(p));
      return next;
    });
    window.scrollTo({ top: 0 });
  };

  return (
    <BlogLayout>
      <Helmet>
        <title>Blog | guzzl.pro</title>
        <meta name="description" content={DESCRIPTION} />
        <link rel="canonical" href={blogUrl()} />
        <meta property="og:title" content="Blog | guzzl.pro" />
        <meta property="og:description" content={DESCRIPTION} />
        <meta property="og:url" content={blogUrl()} />
        <meta name="twitter:title" content="Blog | guzzl.pro" />
        <meta name="twitter:description" content={DESCRIPTION} />
      </Helmet>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-16">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Blog</h1>
        <p className="mt-3 text-muted-foreground">{DESCRIPTION}</p>

        {isLoading ? (
          <div className="mt-10 space-y-6" aria-busy="true">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
          </div>
        ) : articles.length === 0 ? (
          <p className="mt-10 rounded-xl border border-border bg-card p-6 text-muted-foreground" data-testid="blog-empty">
            No articles yet. Check back soon.
          </p>
        ) : (
          <>
            <ul className="mt-10 divide-y divide-border">
              {shown.map((a) => {
                const thumb = articleThumbnail(a);
                const meta = [formatBlogDate(a.published), formatReadTime(a.read_time)].filter(Boolean).join(" · ");
                return (
                  <li key={a.slug} className="py-6 flex gap-4 sm:gap-6 items-start">
                    {thumb && (
                      <img src={thumb} alt="" loading="lazy" className="h-20 w-28 sm:h-24 sm:w-36 shrink-0 rounded-lg object-cover bg-muted" />
                    )}
                    <div className="min-w-0">
                      <h2 className="text-lg sm:text-xl font-semibold leading-snug">
                        <Link to={`/blog/${encodeURIComponent(a.slug)}`} className="hover:text-primary transition-colors">
                          {a.title}
                        </Link>
                      </h2>
                      {meta && <p className="mt-2 text-sm text-muted-foreground">{meta}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>

            {pages > 1 && (
              <nav className="mt-8 flex items-center justify-between" aria-label="Blog pages">
                <Button variant="outline" className="min-h-11" disabled={page <= 1} onClick={() => goTo(page - 1)}>Newer</Button>
                <span className="text-sm text-muted-foreground">Page {page} of {pages}</span>
                <Button variant="outline" className="min-h-11" disabled={page >= pages} onClick={() => goTo(page + 1)}>Older</Button>
              </nav>
            )}
          </>
        )}
      </div>
    </BlogLayout>
  );
}
