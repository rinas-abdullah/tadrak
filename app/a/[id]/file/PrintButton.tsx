'use client';
export default function PrintButton() {
  return <button className="btn-primary btn-sm" onClick={() => window.print()}>تنزيل PDF / طباعة</button>;
}
