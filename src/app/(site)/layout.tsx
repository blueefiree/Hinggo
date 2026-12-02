import { Navbar } from '@/components/Navbar';
import { SubHeader } from '@/components/SubHeader';
import { Footer } from '@/components/Footer';
import { MobileBottomNav } from '@/components/MobileBottomNav';

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <SubHeader />
      <main className="min-h-[60vh] pb-[74px] lg:pb-0">{children}</main>
      <Footer />
      <MobileBottomNav />
    </>
  );
}
