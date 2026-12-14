// One light theme (user's call, 13 Dec 2026): the attribute is fixed so no stored choice can bring dark back.
const html = `(function(){try{document.documentElement.setAttribute("data-theme","light");localStorage.removeItem("ewim-theme-2")}catch(e){}})()`;

export function ThemeScript() {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
