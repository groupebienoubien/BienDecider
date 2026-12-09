import { redirect } from "next/navigation";
import { ProjectResume } from "@/components/site/project-resume";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { getSiteVisitor } from "@/lib/site/visitor";
import { HomeExperience } from "./home-experience";

export default async function Home() {
  const visitor = await getSiteVisitor();
  if (visitor.kind === "developer") redirect("/non-disponible");
  return (
    <>
      <SiteHeader visitor={visitor} />
      <HomeExperience resume={visitor.currentProject && <ProjectResume project={visitor.currentProject} />} />
      <SiteFooter />
    </>
  );
}
