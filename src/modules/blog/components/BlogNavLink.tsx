import { Link } from "react-router-dom";
import { useBlogLinkVisible } from "../hooks";

/** "Blog" link for the public header and footer. Renders nothing while the blog is empty or unreachable. */
export default function BlogNavLink({ className, onClick, children }: { className?: string; onClick?: () => void; children?: React.ReactNode }) {
  const visible = useBlogLinkVisible();
  if (!visible) return null;
  return (
    <Link to="/blog" className={className} onClick={onClick}>
      Blog
      {children}
    </Link>
  );
}
