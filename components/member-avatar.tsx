"use client";

import React from "react";
import { FamilyMember } from "@/types/household";
import { cn } from "@/lib/utils";

interface MemberAvatarProps {
  member?: FamilyMember;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}

export function MemberAvatar({
  member,
  size = "sm",
  className,
}: MemberAvatarProps) {
  const sizeClass = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-7 w-7 text-xs",
    md: "h-9 w-9 text-sm",
    lg: "h-11 w-11 text-base",
  }[size];

  if (!member) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full bg-hearth-subtle text-hearth-muted font-semibold shrink-0 border border-hearth-border",
          sizeClass,
          className
        )}
        title="Unassigned"
      >
        ?
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full font-bold shrink-0 ring-2 ring-white",
        sizeClass,
        className
      )}
      style={{
        backgroundColor: member.softColor,
        color: member.color,
        borderColor: member.color,
      }}
      title={member.name}
    >
      {member.initials}
    </span>
  );
}

interface MemberPillProps {
  member?: FamilyMember;
  labelOverride?: string;
  className?: string;
}

export function MemberPill({ member, labelOverride, className }: MemberPillProps) {
  if (!member) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-hearth-subtle text-hearth-muted border border-hearth-border",
          className
        )}
      >
        {labelOverride ?? "Unassigned"}
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        className
      )}
      style={{
        backgroundColor: member.softColor,
        color: member.color,
      }}
    >
      <span
        className="h-2 w-2 rounded-full shrink-0"
        style={{ backgroundColor: member.color }}
      />
      {labelOverride ?? member.name}
    </span>
  );
}
