import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, LayoutDashboard, LogOut, UserRound } from "lucide-react";

export default function UserMenu({ auth, labels, onOpenCabinet, onOpenAdmin, onSignOut, inline = false }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open || inline) return undefined;
    const onDown = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, inline]);

  const roleLabel =
    auth.role === "admin" ? labels.roleAdmin : auth.role === "coach" ? labels.roleCoach : labels.roleMember;

  const items = (
    <>
      <div className="user-menu-head">
        <span className="user-avatar user-avatar-lg" aria-hidden="true">{auth.initials}</span>
        <div className="user-menu-who">
          <strong>{auth.displayName}</strong>
          <small>{auth.user.email}</small>
          <span className="user-role">{roleLabel}</span>
        </div>
      </div>
      <button type="button" className="user-menu-item" onClick={() => { setOpen(false); onOpenCabinet(); }}>
        <UserRound size={16} aria-hidden="true" />
        {labels.myCabinet}
      </button>
      {auth.isStaff && (
        <button type="button" className="user-menu-item" onClick={() => { setOpen(false); onOpenAdmin(); }}>
          <LayoutDashboard size={16} aria-hidden="true" />
          {labels.adminPanel}
        </button>
      )}
      <button type="button" className="user-menu-item is-danger" onClick={() => { setOpen(false); onSignOut(); }}>
        <LogOut size={16} aria-hidden="true" />
        {labels.logout}
      </button>
    </>
  );

  if (inline) {
    return <div className="user-menu-inline">{items}</div>;
  }

  return (
    <div className="user-menu" ref={rootRef}>
      <button
        type="button"
        className="user-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="user-avatar" aria-hidden="true">{auth.initials}</span>
        <span className="user-trigger-name">{auth.displayName.split(" ")[0]}</span>
        <ChevronDown size={15} aria-hidden="true" className={open ? "is-open" : ""} />
      </button>
      {open && (
        <div className="user-dropdown" role="menu">
          {items}
        </div>
      )}
    </div>
  );
}
