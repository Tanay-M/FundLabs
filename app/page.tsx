import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { BarChart3, GraduationCap, Sparkles, TrendingUp } from "lucide-react"

const features = [
  {
    title: "Compare & Analyze",
    description: "Compare mutual funds and analyze rolling returns",
    icon: BarChart3,
    action: "Start Analysis",
    href: "/dashboard",
    available: true,
  },
  {
    title: "Learn & Quiz",
    description: "Test your understanding of investing concepts",
    icon: GraduationCap,
    action: "Start Quiz",
    href: "/quiz",
    available: true,
  },
  {
    title: "AI Insights",
    description: "Get simplified insights from fund data",
    icon: Sparkles,
    action: "Coming Soon",
    href: "#",
    available: false,
  },
  {
    title: "Market Overview",
    description: "Quick snapshot of market trends",
    icon: TrendingUp,
    action: "View Market",
    href: "/market",
    available: true,
  },
]

function GoogleIcon() {
  return (
    <svg className="w-5 h-5" viewBox="0 0 24 24">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function GitHubIcon() {
  return (
    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
      <path
        fillRule="evenodd"
        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        clipRule="evenodd"
      />
    </svg>
  )
}

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
        <div className="w-full max-w-4xl mx-auto space-y-12">
          {/* Hero Section */}
          <div className="text-center space-y-8">
            {/* Logo */}
            <div className="flex justify-center">
              <div className="relative w-48 h-48 md:w-56 md:h-56">
                <Image
                  src="/images/logo.png"
                  alt="FundLabs Logo"
                  fill
                  className="object-contain drop-shadow-[0_0_30px_rgba(212,175,55,0.3)]"
                  priority
                />
              </div>
            </div>

            {/* Brand Name */}
            <h1 className="text-6xl md:text-7xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-heading)' }}>
              <span className="text-foreground">Fund</span>
              <span className="text-[var(--gold)]">Labs</span>
            </h1>

            {/* Tagline */}
            <p className="text-2xl md:text-3xl font-medium text-[var(--gold)]" style={{ fontFamily: 'var(--font-heading)' }}>
              Analyze. Learn. Grow.
            </p>

            {/* Description */}
            <p className="text-lg text-muted-foreground max-w-xl mx-auto">
              Analyze and compare mutual funds. Learn investing through quizzes.
            </p>
          </div>

          {/* Login Section */}
          <div className="flex flex-col items-center space-y-4">
            <Button
              size="lg"
              className="w-full max-w-sm h-12 bg-foreground text-background hover:bg-foreground/90 font-medium text-base gap-3"
            >
              <GoogleIcon />
              Continue with Google
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="w-full max-w-sm h-12 border-border hover:bg-secondary font-medium text-base gap-3"
            >
              <GitHubIcon />
              Continue with GitHub
            </Button>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-8">
            {features.map((feature) => (
              <Card
                key={feature.title}
                className="bg-card border-border hover:border-[var(--gold)]/50 transition-all duration-300 cursor-pointer group"
              >
                <CardHeader className="space-y-1">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-secondary group-hover:bg-[var(--gold)]/10 transition-colors">
                      <feature.icon className="w-5 h-5 text-[var(--gold)]" />
                    </div>
                    <CardTitle className="text-lg font-semibold text-foreground" style={{ fontFamily: 'var(--font-heading)' }}>
                      {feature.title}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <CardDescription className="text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                  <Button
                    variant={feature.available ? "default" : "secondary"}
                    size="sm"
                    className={
                      feature.available
                        ? "bg-[var(--gold)] text-background hover:bg-[var(--gold-dark)] font-medium"
                        : "text-muted-foreground cursor-not-allowed"
                    }
                    disabled={!feature.available}
                  >
                    {feature.action}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-6 text-center text-muted-foreground text-sm border-t border-border">
        <p>&copy; 2025 FundLabs. All rights reserved.</p>
      </footer>
    </div>
  )
}
