"use client";

import type { ComponentType, SVGProps } from "react";
import Link from "@/components/shared/prefetch-link";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { sidebarNavButtonClassName } from "@/components/shell/sidebar-nav-styles";

type NavSecondaryItem = {
  title: string;
  url: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { weight?: "fill" | "regular" }>;
  isActive?: boolean;
  badge?: number | null;
};

export function NavSecondary({
  items,
  label = "Library",
  onNavigate,
}: {
  items: NavSecondaryItem[];
  label?: string;
  onNavigate?: () => void;
}) {
  return (
    <SidebarGroup className="px-0">
      <SidebarGroupLabel>{label}</SidebarGroupLabel>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton
                asChild
                isActive={item.isActive}
                tooltip={item.title}
                className={sidebarNavButtonClassName}
              >
                <Link href={item.url} aria-current={item.isActive ? "page" : undefined} onClick={onNavigate}>
                  <item.icon weight="regular" />
                  <span className="kocteau-sidebar-label">{item.title}</span>
                </Link>
              </SidebarMenuButton>
              {item.badge && item.badge > 0 ? (
                <SidebarMenuBadge
                  role="status"
                  aria-label={`${item.badge} unread`}
                  className="right-2 !h-1.5 !w-1.5 !min-w-[0.375rem] rounded-full bg-sidebar-foreground/72 !p-0 text-transparent shadow-[0_0_0_2px_var(--sidebar)] peer-data-active/menu-button:bg-sidebar-foreground"
                />
              ) : null}
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );
}
