import Link from "next/link";
export default function SearchForm({
  query = "",
  scope = "public",
  preview = false,
  type = "",
}: {
  query?: string;
  scope?: string;
  preview?: boolean;
  type?: string;
}) {
  return (
    <form
      key={JSON.stringify([query, scope, type])}
      action="/search"
      method="get"
      className="reader-search"
      role="search"
    >
      <div className="search-field">
        <label htmlFor="reader-query">
          Search concepts, tools and developments
        </label>
        <input
          id="reader-query"
          name="q"
          type="search"
          maxLength={160}
          defaultValue={query}
          placeholder="Try coding, pricing or MCP"
        />
      </div>
      <div className="search-field">
        <label htmlFor="reader-type">Result type</label>
        <select name="type" id="reader-type" defaultValue={type}>
          <option value="">All types</option>
          {type &&
            ![
              "Tool",
              "Development",
              "Guide",
              ...(preview ? ["Glossary"] : []),
            ].includes(type) && (
              <option value={type}>Unavailable result type</option>
            )}
          {[
            "Tool",
            "Development",
            "Guide",
            ...(preview ? ["Glossary"] : []),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </div>
      {preview && (
        <div className="search-field">
          <label htmlFor="reader-scope">Content scope</label>
          <select id="reader-scope" name="scope" defaultValue={scope}>
            {!["public", "preview"].includes(scope) && (
              <option value={scope}>Unavailable content scope</option>
            )}
            <option value="public">Published reading only</option>
            <option value="preview">Local learning drafts only</option>
          </select>
        </div>
      )}
      <button type="submit">Search</button>
      {(query || type || scope !== "public") && (
        <Link href="/search">Reset search</Link>
      )}
    </form>
  );
}
