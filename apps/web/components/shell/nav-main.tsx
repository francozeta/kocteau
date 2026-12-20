"use client";

import type { ComponentType, SVGProps } from "react";
import ReadingLinkStatus from "@/components/shell/reading-link-status";
import Link from "@/components/shared/prefetch-link";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { sidebarPrimaryNavButtonClassName } from "@/components/shell/sidebar-nav-styles";

type NavMainItem = {
  title: string;
  url: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { weight?: "fill" | "regular" }>;
  isActive?: boolean;
  onClick?: () => void;
};

export function NavMain({
  items,
  label,
  onNavigate,
}: {
  items: NavMainItem[];
  label?: string;
  onNavigate?: () => void;
}) {
  return (
    <SidebarGroup className="px-0">
      {label ? <SidebarGroupLabel>{label}</SidebarGroupLabel> : null}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                isActive={item.isActive}
                tooltip={item.title}
                size="lg"
                className={sidebarPrimaryNavButtonClassName}
              >
                <Link
                  href={item.url}
                  aria-current={item.isActive ? "page" : undefined}
                  onClick={() => {
                    item.onClick?.();
                    onNavigate?.();
                  }}
                >
                  <item.icon weight="regular" />
                  <span className="kocteau-sidebar-label">{item.title}</span>
                  {item.url === "/reviews" || item.url === "/" ? <ReadingLinkStatus /> : null}
                  {item.url === "/library" ? <ReadingLinkStatus label="Loading library" /> : null}
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
