import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/lib/auth-context";
import { applySeasonalTheme, getActiveSeason } from "@/lib/seasonal-theme";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Subscribe from "./pages/Subscribe";
import VipClub from "./pages/VipClub";
import Profile from "./pages/Profile";
import GamePage from "./pages/GamePage";
import NotFound from "./pages/NotFound";
import AdminBugReports from "./pages/AdminBugReports";
import PaymentSuccess from "./pages/PaymentSuccess";
import InvitePage from "./pages/InvitePage";
import ChallengePage from "./pages/ChallengePage";
import InstallBanner from "@/components/InstallBanner";
import CollectibleReveal from "@/components/collectibles/CollectibleReveal";
import { useEffect, useState } from "react";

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
            <AppShell seasonBanner={seasonBanner} />
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
