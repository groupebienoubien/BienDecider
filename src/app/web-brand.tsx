import Link from "next/link";

export function BrandMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 42 38">
      <path d="M5 26C1 17 10 5 19 7c10 2 6 16-2 17-8 1-3-15 9-16 12-1 14 12 7 19-4 4-10 5-15 4l-8 4 2-7" />
    </svg>
  );
}

export function WebBrand() {
  return (
    <Link aria-label="BienDecider, accueil" className="web-brand" href="/">
      <BrandMark />
      <span>Bien<em>Decider</em></span>
    </Link>
  );
}
