import { CreativeStarterKit } from '@/components/creative-starter-kit';
import { HomeMotion } from '@/components/home-motion';
import { WorkflowLogoMarquee } from '@/components/workflow-logo-marquee';
import { HomeMotionInterlude } from '@/components/home-motion-interlude';
import { PrimaryBookingOffer } from '@/components/primary-booking-offer';
import { ContentLabReferral } from '@/components/content-lab-referral';
import { createFileRoute } from '@tanstack/react-router';
import { ServiceFAQ } from '@/components/service-faq';
import { SmartWelcomeBundle } from '@/components/smart-welcome-bundle';
import { HOME_HERO_PHOTO } from '@/lib/home-hero-photo';
import { HomeHero, SolutionsSection, ProblemSection, ProcessSection, FinalCTA } from '@/components/editorial-sections';
export const Route = createFileRoute('/')({
 head:()=>({meta:[{title:'Digital Business Tools, Websites & AI Solutions | The Launch Era'},{name:'description',content:'Explore practical digital solutions for service businesses: custom websites, booking systems, AI assistants and organized workflows.'},{property:'og:title',content:'The Launch Era — Digital tools that move your business forward.'},{property:'og:description',content:'Websites, booking systems and AI-powered support designed to make the work behind your business easier.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}],links:[{rel:'preload',as:'image',href:HOME_HERO_PHOTO},{rel:'canonical',href:'https://thelaunchera.com/'},{rel:'alternate',hrefLang:'en-US',href:'https://thelaunchera.com/'},{rel:'alternate',hrefLang:'es-US',href:'https://thelaunchera.com/es'},{rel:'alternate',hrefLang:'x-default',href:'https://thelaunchera.com/'}]}),
 component:Index,
});
function Index(){return <main className="sales-home"><HomeMotion/><HomeHero/><SmartWelcomeBundle lang="en"/><PrimaryBookingOffer lang="en"/><SolutionsSection/><ProblemSection/><ProcessSection/><CreativeStarterKit lang="en"/><FinalCTA/><ServiceFAQ topic="general" lang="en"/><ContentLabReferral lang="en"/></main>}