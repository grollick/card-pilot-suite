import sanitizeHtml from "npm:sanitize-html@2.13.1";

/** Email bodies keep plain formatting only: no scripts, forms, embeds, event handlers or odd link types. */
export function cleanEmailHtml(html: unknown): string {
  return sanitizeHtml(typeof html === "string" ? html : "", {
    allowedTags: [
      "a", "b", "strong", "i", "em", "u", "s", "p", "br", "hr", "div", "span", "blockquote", "pre", "code",
      "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li",
      "table", "thead", "tbody", "tfoot", "tr", "th", "td", "img", "small", "sup", "sub", "center", "font",
    ],
    allowedAttributes: {
      "*": ["style", "align", "valign", "width", "height", "bgcolor", "color", "dir"],
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height"],
      table: ["cellpadding", "cellspacing", "border", "role"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan"],
      font: ["face", "size"],
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }) },
    allowedStyles: {
      "*": {
        "color": [/^[#a-z0-9(),.%\s-]+$/i], "background-color": [/^[#a-z0-9(),.%\s-]+$/i], "background": [/^[#a-z0-9(),.%\s-]+$/i],
        "text-align": [/^(left|right|center|justify)$/i], "text-decoration": [/^[a-z\s-]+$/i],
        "font-size": [/^[\d.]+(px|em|rem|%|pt)$/i], "font-weight": [/^[a-z0-9]+$/i], "font-style": [/^[a-z]+$/i],
        "font-family": [/^[a-z0-9\s,'"-]+$/i], "line-height": [/^[\d.]+(px|em|rem|%)?$/i],
        "margin": [/^[\d.\s a-z%-]+$/i], "margin-top": [/^[\d.a-z%-]+$/i], "margin-bottom": [/^[\d.a-z%-]+$/i],
        "margin-left": [/^[\d.a-z%-]+$/i], "margin-right": [/^[\d.a-z%-]+$/i],
        "padding": [/^[\d.\s a-z%]+$/i], "padding-top": [/^[\d.a-z%]+$/i], "padding-bottom": [/^[\d.a-z%]+$/i],
        "padding-left": [/^[\d.a-z%]+$/i], "padding-right": [/^[\d.a-z%]+$/i],
        "border": [/^[#a-z0-9(),.%\s-]+$/i], "border-top": [/^[#a-z0-9(),.%\s-]+$/i], "border-bottom": [/^[#a-z0-9(),.%\s-]+$/i],
        "border-radius": [/^[\d.\s a-z%]+$/i], "border-collapse": [/^[a-z]+$/i],
        "width": [/^[\d.]+(px|em|rem|%)$|^auto$/i], "max-width": [/^[\d.]+(px|em|rem|%)$/i], "height": [/^[\d.]+(px|em|rem|%)$|^auto$/i],
        "display": [/^(block|inline|inline-block|table|table-cell|table-row|none)$/i],
        "vertical-align": [/^[a-z-]+$/i], "white-space": [/^[a-z-]+$/i], "overflow": [/^[a-z]+$/i],
      },
    },
  });
}
