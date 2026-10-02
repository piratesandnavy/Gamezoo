import { Helmet } from "react-helmet-async";

const SITE = "GameZoo Central";
const BASE = "https://www.gamezoo.app";

interface SeoProps {
  title: string;
  description: string;
  path?: string;
}

/** Per-route head metadata (title, description, og:*, canonical). */
export default function Seo({ title, description, path = "/" }: SeoProps) {
  const fullTitle = title === SITE ? title : `${title} — ${SITE}`;
  const url = `${BASE}${path}`;
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
    </Helmet>
  );
}
