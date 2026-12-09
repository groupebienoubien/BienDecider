import Link from "next/link";

export default function NotFound() {
  return (
    <main className="web-home py-12" id="contenu" tabIndex={-1}>
      <h1 className="font-serif text-3xl text-forest">Page introuvable</h1>
      <Link className="mt-4 inline-flex min-h-11 items-center text-forest underline" href="/">
        Retour à l’accueil
      </Link>
    </main>
  );
}
