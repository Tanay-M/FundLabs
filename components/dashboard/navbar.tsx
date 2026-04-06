"use client"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { TrendingUp, User } from "lucide-react"

const navItems = [
  { name: "Dashboard", href: "#", active: true },
  { name: "Quiz", href: "#", active: false },
  { name: "Compare", href: "#", active: false },
]

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between px-6">
        {/* Logo */}
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
            <TrendingUp className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-semibold tracking-tight text-foreground">
            FundAnalyser
          </span>
        </div>

        {/* Navigation */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => (
            <a
              key={item.name}
              href={item.href}
              className={cn(
                "px-4 py-2 rounded-lg text-sm font-medium transition-colors",
                item.active
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              )}
            >
              {item.name}
            </a>
          ))}
        </nav>

        {/* Login Button */}
        <Button variant="outline" className="gap-2 border-primary/30 hover:bg-primary/10 hover:text-primary">
          <User className="h-4 w-4" />
          <span>Login</span>
        </Button>
      </div>
    </header>
  )
}
