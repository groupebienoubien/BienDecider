import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { HomeExperience } from "./home-experience";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <HomeExperience />
      <SiteFooter />
    </>
  );
}
