import { useMemo } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import NotFound from "@/modules/shared/pages/NotFound";
import { articleLangAttrs, blogUrl, formatBlogDate, formatReadTime, jsonLdText, prepareArticle } from "@/lib/blog";
import BlogLayout from "../components/BlogLayout";
import BlogShareButtons from "../components/BlogShareButtons";
import { useBlogArticle } from "../hooks";

// Styles for the article's own HTML, using the site's colours and fonts.
const CONTENT_CLASS = [
  "mt-8 text-base leading-7 text-foreground/90 break-words",
  "[&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h2]:scroll-mt-24",
  "[&_h3]:mt-8 [&_h3]:mb-2 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:text-foreground [&_h3]:scroll-mt-24",
  "[&_h4]:mt-6 [&_h4]:mb-2 [&_h4]:font-semibold [&_h4]:text-foreground",
  "[&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:ps-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:ps-6 [&_li]:my-1.5",
  "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
  "[&_blockquote]:my-6 [&_blockquote]:border-s-4 [&_blockquote]:border-primary/40 [&_blockquote]:ps-4 [&_blockquote]:text-muted-foreground",
  "[&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm",
  "[&_pre]:my-6 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-muted [&_pre]:p-4",
  "[&_table]:my-6 [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_table]:text-sm",
  "[&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-3 [&_th]:py-2 [&_th]:text-start [&_th]:font-semibold",
  "[&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top",
  "[&_img]:my-6 [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-lg [&_hr]:my-8 [&_hr]:border-border",
].join(" ");

export default function BlogArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: article, isLoading, error } = useBlogArticle(slug);
  const prepared = useMemo(() => prepareArticle(article?.content_html), [article?.content_html]);

  if (!slug || (!article && (error as any)?.status === 404)) return <NotFound />;

  if (!article) {
    return (
      <BlogLayout>
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 md:py-16">
          {isLoading ? (
            <div className="space-y-4" aria-busy="true">
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-64 w-full" />
            </div>
          ) : (
            <div className="rounded-xl border border-border bg-card p-6">
              <p className="text-muted-foreground">We couldn't load this article right now. Please try again in a minute.</p>
              <Link to="/blog" className="mt-4 inline-flex min-h-11 items-center text-primary underline underline-offset-2">Back to the blog</Link>
            </div>
          )}
        </div>
      </BlogLayout>
    );
  }

  const canonical = blogUrl(article.slug || slug);
  const description = article.meta_description || "";
  const ld = jsonLdText(article.jsonLd, canonical);
  const meta = [formatBlogDate(article.published), formatReadTime(article.read_time)].filter(Boolean).join(" · ");

  return (
    <BlogLayout>
      <Helmet>
        <title>{article.title}</title>
        <link rel="canonical" href={canonical} />
        <meta property="og:title" content={article.title} />
        <meta property="og:type" content="article" />
        <meta property="og:url" content={canonical} />
        <meta name="twitter:title" content={article.title} />
        {description && <meta name="description" content={description} />}
        {description && <meta property="og:description" content={description} />}
        {description && <meta name="twitter:description" content={description} />}
        {ld && <script type="application/ld+json">{ld}</script>}
      </Helmet>

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-14" {...articleLangAttrs(article.language)}>
        <Link to="/blog" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" /> Blog
        </Link>
        <header className="mt-2">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-tight">{article.title}</h1>
          {meta && <p className="mt-3 text-sm text-muted-foreground">{meta}</p>}
        </header>

        <BlogShareButtons articleUrl={canonical} />

        {prepared.toc.length > 0 && (
          <nav aria-label="Contents" className="mt-8 rounded-xl border border-border bg-card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Contents</p>
            <ol className="mt-3 space-y-1">
              {prepared.toc.map((t) => (
                <li key={t.id}>
                  <a href={`#${t.id}`} className="flex min-h-9 items-center text-sm text-foreground/80 hover:text-primary transition-colors">{t.text}</a>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div className={CONTENT_CLASS} dangerouslySetInnerHTML={{ __html: prepared.html }} />
      </article>
    </BlogLayout>
  );
}
