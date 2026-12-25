'use client';
import {useId, useState, type ReactNode} from 'react';

/** Một nhóm hàng có nhóm con: tên vẫn là liên kết, mũi tên chỉ sổ/thu nhóm con. */
export default function CatalogGroup({link, label, open: initial, children}: {link: ReactNode; label: string; open: boolean; children: ReactNode}) {
  const [open, setOpen] = useState(initial);
  const id = useId();
  return <div className="catalog-group">{link}
    <button type="button" className="catalog-expand" aria-expanded={open} aria-controls={id} aria-label={label} onClick={() => setOpen(!open)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
    <div className="subcategories" id={id} hidden={!open}>{children}</div>
  </div>;
}
