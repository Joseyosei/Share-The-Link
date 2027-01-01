import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import ForgotPassword from "./pages/ForgotPassword";
import Dashboard from "./pages/Dashboard";
import DashboardLinks from "./pages/DashboardLinks";
import SocialCallback from "./pages/SocialCallback";
import DashboardSettings from "./pages/DashboardSettings";
import DashboardAppearance from "./pages/DashboardAppearance";
import Analytics from "./pages/Analytics";
import Profile from "./pages/Profile";
import StorefrontStudio from "./pages/StorefrontStudio";
import CreatorWebsite from "./pages/CreatorWebsite";
import Streaming from "./pages/Streaming";
import CreatorAI from "./pages/CreatorAI";
import FeaturesPage from "./pages/FeaturesPage";
import PricingPage from "./pages/PricingPage";
import AboutPage from "./pages/AboutPage";
import BlogPage from "./pages/BlogPage";
import CareersPage from "./pages/CareersPage";
import ContactPage from "./pages/ContactPage";
import PrivacyPage from "./pages/PrivacyPage";
import TermsPage from "./pages/TermsPage";
import SecurityPage from "./pages/SecurityPage";
import IntegrationsPage from "./pages/IntegrationsPage";
import ChangelogPage from "./pages/ChangelogPage";
import ConnectDashboard from "./pages/ConnectDashboard";
import StorefrontPage from "./pages/StorefrontPage";
import { DigitalStore,DigitalOrder } from "./pages/DigitalStore";
import LiveStreamPage from "./pages/LiveStreamPage";
import MediaPage from "./pages/MediaPage";
import SubscriptionSuccess from "./pages/SubscriptionSuccess";
import HelpPage from "./pages/HelpPage";
import DashboardMedia from "./pages/DashboardMedia";
import DocsPage from "./pages/DocsPage";
import TemplatesPage from "./pages/TemplatesPage";
import DashboardIntegrations from "./pages/DashboardIntegrations";
import DashboardQRCode from "./pages/DashboardQRCode";
import DashboardBookings from "./pages/DashboardBookings";
import DashboardReviews from "./pages/DashboardReviews";
import AdminPage from "./pages/AdminPage";
import AIAgentDashboard from "./pages/AIAgentDashboard";
import DashboardSupport from "./pages/DashboardSupport";
import DashboardSubscribers from "./pages/DashboardSubscribers";
import DashboardTipJar from "./pages/DashboardTipJar";
import DashboardAutoReply from "./pages/DashboardAutoReply";
import DashboardWebhooks from "./pages/DashboardWebhooks";
import DashboardTeam from "./pages/DashboardTeam";
import DashboardDomains from "./pages/DashboardDomains";
import DashboardABTesting from "./pages/DashboardABTesting";
import DashboardForms from "./pages/DashboardForms";
import PublicForm from "./pages/PublicForm";
import Discover from "./pages/Discover";
import { LiveMiniPlayer } from "./components/dashboard/LiveMiniPlayer";
import { CookieConsent } from "./components/CookieConsent";
import { AccessibilityButton } from "./components/AccessibilityButton";
import AuthCallback from "./pages/AuthCallback";
import AppleAuthCallback from "./pages/AppleAuthCallback";
import AppleProfileSetup from "./pages/AppleProfileSetup";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <SonnerToaster />
      <AuthProvider>
      <BrowserRouter>
        <LiveMiniPlayer />
        <CookieConsent />
        <AccessibilityButton />
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Index />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/apple/callback" element={<AppleAuthCallback />} />
          <Route path="/auth/apple/setup" element={<AppleProfileSetup />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/careers" element={<CareersPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/security" element={<SecurityPage />} />
          <Route path="/integrations" element={<IntegrationsPage />} />
          <Route path="/changelog" element={<ChangelogPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/templates" element={<TemplatesPage />} />
          {/* Public storefront - anyone can view */}
          <Route path="/site/:username" element={<CreatorWebsite />} />
          <Route path="/shop/:username" element={<DigitalStore />} />
          <Route path="/commerce/order" element={<DigitalOrder />} />
          <Route path="/store/:accountId" element={<StorefrontPage />} />
          
          {/* Public live stream viewer page */}
          <Route path="/live/:username" element={<LiveStreamPage />} />
          
          {/* Public form submission page */}
          <Route path="/form/:formId" element={<PublicForm />} />

          {/* Public media/explore page */}
          <Route path="/media" element={<MediaPage />} />
          
          {/* Subscription success page */}
          <Route path="/subscription/success" element={<SubscriptionSuccess />} />
          <Route path="/subscription-success" element={<SubscriptionSuccess />} />
          
          {/* Protected routes - require authentication */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/dashboard/social/callback/:provider" element={<ProtectedRoute><SocialCallback /></ProtectedRoute>} />
          <Route path="/dashboard/links" element={<ProtectedRoute><DashboardLinks /></ProtectedRoute>} />
          <Route path="/dashboard/settings" element={<ProtectedRoute><DashboardSettings /></ProtectedRoute>} />
          <Route path="/dashboard/website" element={<ProtectedRoute><StorefrontStudio /></ProtectedRoute>} />
          <Route path="/dashboard/appearance" element={<ProtectedRoute><DashboardAppearance /></ProtectedRoute>} />
          <Route path="/dashboard/media" element={<ProtectedRoute><DashboardMedia /></ProtectedRoute>} />
          <Route path="/dashboard/qr-code" element={<ProtectedRoute><DashboardQRCode /></ProtectedRoute>} />
          <Route path="/dashboard/bookings" element={<ProtectedRoute><DashboardBookings /></ProtectedRoute>} />
          <Route path="/dashboard/reviews" element={<ProtectedRoute><DashboardReviews /></ProtectedRoute>} />
          <Route path="/analytics" element={<ProtectedRoute><Analytics /></ProtectedRoute>} />
          <Route path="/streaming" element={<ProtectedRoute><Streaming /></ProtectedRoute>} />
          <Route path="/discover" element={<ProtectedRoute><Discover /></ProtectedRoute>} />
          <Route path="/ai-builder" element={<ProtectedRoute><CreatorAI initialMode="website" /></ProtectedRoute>} />
          <Route path="/connect" element={<ProtectedRoute><ConnectDashboard /></ProtectedRoute>} />
          <Route path="/connect/onboarding" element={<ProtectedRoute><ConnectDashboard /></ProtectedRoute>} />
          <Route path="/help" element={<ProtectedRoute><HelpPage /></ProtectedRoute>} />
          <Route path="/dashboard/integrations" element={<ProtectedRoute><DashboardIntegrations /></ProtectedRoute>} />
          <Route path="/dashboard/stl-bot" element={<ProtectedRoute><CreatorAI /></ProtectedRoute>} />
          <Route path="/dashboard/ai-agent" element={<ProtectedRoute><AIAgentDashboard /></ProtectedRoute>} />
          <Route path="/dashboard/ai-assistant" element={<ProtectedRoute><CreatorAI /></ProtectedRoute>} />
          <Route path="/dashboard/support" element={<ProtectedRoute><DashboardSupport /></ProtectedRoute>} />
          <Route path="/dashboard/subscribers" element={<ProtectedRoute><DashboardSubscribers /></ProtectedRoute>} />
          <Route path="/dashboard/tip-jar" element={<ProtectedRoute><DashboardTipJar /></ProtectedRoute>} />
          <Route path="/dashboard/webhooks" element={<ProtectedRoute><DashboardWebhooks /></ProtectedRoute>} />
          <Route path="/dashboard/team" element={<ProtectedRoute><DashboardTeam /></ProtectedRoute>} />
          <Route path="/dashboard/domains" element={<ProtectedRoute><DashboardDomains /></ProtectedRoute>} />
          <Route path="/dashboard/ab-testing" element={<ProtectedRoute><DashboardABTesting /></ProtectedRoute>} />
          <Route path="/dashboard/forms" element={<ProtectedRoute><DashboardForms /></ProtectedRoute>} />
          <Route path="/dashboard/auto-reply" element={<ProtectedRoute><DashboardAutoReply /></ProtectedRoute>} />
          <Route path="/dashboard/admin" element={<ProtectedRoute><AdminPage /></ProtectedRoute>} />
          
          {/* Public profile page - must be last due to dynamic route */}
          <Route path="/:username" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
