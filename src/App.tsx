import { useEffect, useState, lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import PetCelebration from "@/components/home-pet/PetCelebration";
import MutationReveal from "@/components/home-pet/MutationReveal";
import FirstGameBanner from "@/components/onboarding/FirstGameBanner";
import GuestPetAward from "@/components/onboarding/GuestPetAward";
import PetSpectator from "@/components/home-pet/PetSpectator";
import DuelSettlementAlert from "@/components/DuelSettlementAlert";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { applySeasonalTheme, getActiveSeason } from "@/lib/seasonal-theme";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Index from "./pages/Index";
const Login = lazy(() => import("./pages/Login"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Subscribe = lazy(() => import("./pages/Subscribe"));
const VipClub = lazy(() => import("./pages/VipClub"));
const Profile = lazy(() => import("./pages/Profile"));
const GamePage = lazy(() => import("./pages/GamePage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
import { Navigate } from "react-router-dom";
const PaymentSuccess = lazy(() => import("./pages/PaymentSuccess"));
const InvitePage = lazy(() => import("./pages/InvitePage"));
const ChallengePage = lazy(() => import("./pages/ChallengePage"));
// HomePet page removed — pet is now a sticker widget on Profile
import InstallBanner from "@/components/InstallBanner";
import CollectibleReveal from "@/components/collectibles/CollectibleReveal";
import QuestActiveBar from "@/components/onboarding/QuestActiveBar";
import { useScreenShake } from "@/hooks/use-screen-shake";

const queryClient = new QueryClient();

const App = () => {
  const [seasonBanner, setSeasonBanner] = useState<string | null>(null);

  useEffect(() => {
    const season = applySeasonalTheme();
    if (season) {
      setSeasonBanner(`${season.emoji} ${season.name} Theme Active`);
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <AuthProvider>
          <BrowserRouter>
            <PetCelebration />
            <MutationReveal />
            <AppShell seasonBanner={seasonBanner} />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

function AppShell({ seasonBanner }: { seasonBanner: string | null }) {
  const { pendingReveal, clearReveal } = useAuth();
  const { shakeClass } = useScreenShake();

  return (
    <div className={`flex flex-col min-h-screen ${shakeClass}`}>
      {seasonBanner && (
        <div className="bg-primary/10 border-b border-primary/20 text-center py-1">
          <p className="font-display text-[10px] tracking-widest text-primary/80">{seasonBanner}</p>
        </div>
      )}
      <Navbar />
      <QuestActiveBar />
      <FirstGameBanner />
      <PetSpectator />
      <DuelSettlementAlert />
      <main className="flex-1">
        <Suspense fallback={<div className="py-20 text-center text-muted-foreground text-sm">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/subscribe" element={<Subscribe />} />
            <Route path="/vip-club" element={<VipClub />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/game/:gameId" element={<GamePage />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/bugs" element={<Navigate to="/admin?tab=bugs" replace />} />
            <Route path="/payment-success" element={<PaymentSuccess />} />
            <Route path="/invite/:username" element={<InvitePage />} />
            <Route path="/challenge/:challengeId" element={<ChallengePage />} />
            <Route path="/challenge/:username/:gameSlug" element={<ChallengePage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <InstallBanner />
      <GuestPetAward />

      {/* Welcome gift reveal overlay */}
      {pendingReveal && (
        <CollectibleReveal sprite={pendingReveal} onClose={clearReveal} />
      )}
    </div>
  );
}

export default App;
