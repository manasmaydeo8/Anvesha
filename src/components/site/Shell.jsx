import React, { useState, useEffect } from "react";
import { useAuth } from "../../context/AuthContext";
import {
  Plus,
  Sun,
  Moon,
  Compass,
  PlusCircle,
  BookOpen,
  Info,
  LogOut,
} from "lucide-react";

export function Shell({ currentRoute = "/", onNavigate, children }) {
  const { user, signOut } = useAuth();
  const [darkMode, setDarkMode] = useState(() => {
    return (
      localStorage.getItem("fieldguide.theme") === "dark" ||
      document.documentElement.classList.contains("dark")
    );
  });

  useEffect(() => {
    let meta = document.querySelector('meta[name="color-scheme"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "color-scheme";
      document.head.appendChild(meta);
    }
    if (darkMode) {
      document.documentElement.classList.add("dark");
      meta.content = "dark";
      localStorage.setItem("fieldguide.theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      meta.content = "light";
      localStorage.setItem("fieldguide.theme", "light");
    }
  }, [darkMode]);

  const toggleTheme = () => setDarkMode((prev) => !prev);

  const navItems = [
    { label: "DISCOVER", route: "/" },
    { label: "CONTRIBUTE", route: "/contribute" },
    { label: "ABOUT", route: "/about" },
  ];

  const mobileTabs = [
    {
      label: "Discover",
      route: "/",
      icon: Compass,
      isActive: currentRoute === "/" || currentRoute.startsWith("/languages"),
    },
    {
      label: "Contribute",
      route: "/contribute",
      icon: PlusCircle,
      isActive: currentRoute === "/contribute",
    },
    {
      label: "Notebook",
      route: "/me",
      icon: BookOpen,
      isActive: currentRoute === "/me",
    },
    {
      label: "About",
      route: "/about",
      icon: Info,
      isActive: currentRoute === "/about",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* 56px mobile / 64px desktop Sticky Top Bar */}
      <header className="sticky top-0 z-40 h-14 md:h-16 w-full border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="max-w-[1120px] mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          {/* Left: Serif Wordmark & Desktop Nav */}
          <div className="flex items-center gap-6 lg:gap-10 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="font-display font-medium text-[17px] sm:text-[18px] text-foreground tracking-tight hover:opacity-80 transition-opacity cursor-pointer shrink-0"
            >
              ANVESHA
            </button>

            {/* Desktop Nav links */}
            <nav
              aria-label="Primary"
              className="hidden md:flex items-center gap-5 lg:gap-7"
            >
              {navItems.map((item) => {
                const isActive =
                  item.route === "/"
                    ? currentRoute === "/" ||
                      currentRoute.startsWith("/languages")
                    : currentRoute === item.route;
                return (
                  <button
                    key={item.label}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => onNavigate(item.route)}
                    className={`font-mono text-[12px] lg:text-[13px] uppercase tracking-wider transition-colors cursor-pointer relative py-1 whitespace-nowrap ${
                      isActive
                        ? "text-foreground font-medium"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Auth / Actions */}
          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            {user ? (
              <>
                {/* Initials Avatar (navigates to Notebook on tap) */}
                <button
                  type="button"
                  onClick={() => onNavigate("/me")}
                  className="w-8 h-8 md:w-7 md:h-7 rounded-full bg-card border border-border flex items-center justify-center font-mono text-[11px] font-medium text-foreground select-none hover:border-foreground/40 transition-colors cursor-pointer"
                  title={`${user.name} — Open Notebook`}
                  aria-label="Open Notebook"
                >
                  {user.initials || "ME"}
                </button>

                {/* Desktop Notebook link */}
                <button
                  type="button"
                  aria-current={currentRoute === "/me" ? "page" : undefined}
                  onClick={() => onNavigate("/me")}
                  className={`font-mono text-[12px] uppercase tracking-wider hidden md:inline transition-colors cursor-pointer ${
                    currentRoute === "/me"
                      ? "text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  NOTEBOOK
                </button>

                {/* + Add a language (desktop/tablet) */}
                <button
                  type="button"
                  onClick={() => onNavigate("/contribute?type=language")}
                  className="hidden sm:inline-flex items-center gap-1.5 bg-background border border-border hover:bg-card text-foreground font-mono text-[11px] lg:text-[12px] uppercase tracking-wider h-8 px-3 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add a language</span>
                </button>

                {/* Sign out */}
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex items-center gap-1 font-mono text-[11px] sm:text-[12px] uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors cursor-pointer px-1.5 py-1"
                >
                  <LogOut className="w-3.5 h-3.5 sm:hidden" />
                  <span className="hidden sm:inline">SIGN OUT</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate("/signin")}
                className="font-mono text-[12px] sm:text-[13px] uppercase tracking-wider text-foreground hover:text-primary transition-colors cursor-pointer py-1 px-1"
              >
                Sign in
              </button>
            )}

            {/* Theme Toggle (Dark / Light) */}
            <button
              type="button"
              onClick={toggleTheme}
              title={darkMode ? "Switch to light paper" : "Switch to dark ink"}
              aria-label="Toggle theme"
              className="w-8 h-8 rounded-full border border-border bg-background hover:bg-card flex items-center justify-center text-foreground transition-colors cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-[1120px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-12">
        {children}
      </main>

      {/* Editorial Colophon Footer */}
      <footer className="hairline-t pt-10 pb-24 md:py-12 mt-12 md:mt-20 text-muted-foreground font-mono text-[12px]">
        <div className="max-w-[1120px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-4">
            <span className="font-display font-medium text-foreground">
              The Language Field Guide
            </span>
            <span>·</span>
            <span>SPECIMEN COMPENDIUM</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <button
              type="button"
              onClick={() => onNavigate("/")}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              INDEX
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/contribute")}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              CONTRIBUTE
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/about")}
              className="hover:text-foreground transition-colors cursor-pointer"
            >
              ABOUT
            </button>
            <span>·</span>
            <span>VER. 2026</span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.label}
                type="button"
                aria-current={tab.isActive ? "page" : undefined}
                onClick={() => onNavigate(tab.route)}
                className={`relative flex flex-col items-center justify-center gap-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                  tab.isActive
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.isActive && (
                  <span className="absolute top-0 inset-x-4 h-[2px] bg-primary rounded-b" />
                )}
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
