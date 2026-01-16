'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  SidebarProvider,
  Sidebar,
  SidebarTrigger,
  SidebarInset,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { ClipboardList, LayoutGrid, ShoppingBag, Settings, History, BellRing, Tag } from 'lucide-react';
import { Button } from './ui/button';
import { AdminProvider, useAdmin } from '@/context/AdminProvider';
import { cn } from '@/lib/utils';

function AdminSidebarInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isRinging } = useAdmin();

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 p-2">
            <Button variant="ghost" size="icon" className="shrink-0" asChild>
              <Link href="/">
                <ShoppingBag />
              </Link>
            </Button>
            <p className="font-semibold text-lg group-data-[collapsible=icon]:hidden">
              Sendhur Admin
            </p>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname === '/adminsendhur'}
                tooltip="Live Orders"
              >
                <Link href="/adminsendhur">
                  <ClipboardList />
                  <span>Live Orders</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/adminsendhur/past-orders')}
                tooltip="Past Orders"
              >
                <Link href="/adminsendhur/past-orders">
                  <History />
                  <span>Past Orders</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/adminsendhur/menu')}
                tooltip="Menu"
              >
                <Link href="/adminsendhur/menu">
                  <LayoutGrid />
                  <span>Menu</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
             <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/adminsendhur/offer')}
                tooltip="Offer"
              >
                <Link href="/adminsendhur/offer">
                  <Tag />
                  <span>Offer</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton
                asChild
                isActive={pathname.startsWith('/adminsendhur/settings')}
                tooltip="Settings"
              >
                <Link href="/adminsendhur/settings">
                  <Settings />
                  <span>Settings</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="flex h-12 items-center gap-2 border-b bg-background px-4 print:hidden">
          <SidebarTrigger />
          <h1 className="flex-1 text-lg font-semibold">Admin Panel</h1>
          {isRinging && <BellRing className={cn("text-primary animate-pulse")} />}
        </header>
        {children}
      </SidebarInset>
    </SidebarProvider>
  );
}

export default function AdminSidebar({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminProvider>
      <AdminSidebarInner>{children}</AdminSidebarInner>
    </AdminProvider>
  );
}
