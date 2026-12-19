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
import { sidebarPrimaryNavButtonClassName } from "@/components/shell/sidebar-nav-styles";

type NavMainItem = {
  title: string;
  url: string;
  icon: ComponentType<SVGProps<SVGSVGElement> & { weight?: "fill" | "regular" }>;
  isActive?: boolean;
  badge?: number | null;
  external?: boolean;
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
                {item.external ? (
                  <a
                    href={item.url}
                    aria-current={item.isActive ? "page" : undefined}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => {
                      item.onClick?.();
                      onNavigate?.();
                    }}
                  >
                    <item.icon weight="regular" />
                    <span className="kocteau-sidebar-label">{item.title}</span>
                  </a>
                ) : (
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
                  </Link>
                )}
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
