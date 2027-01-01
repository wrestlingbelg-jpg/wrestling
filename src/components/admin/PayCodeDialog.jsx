import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, X } from "lucide-react";
import { dueFor, euro, payNote } from "../../lib/membership";
import { bankText, qrMatrix, qrPath, showIban, transferCode } from "../../lib/qr";

const TEXT = {
  nl: { title: "QR-code van {name}", hint: "Laat de leerling dit scannen met de app van de bank, of stuur de afbeelding door.", amount: "Bedrag", holder: "Naam", iban: "Rekening", note: "Mededeling", save: "Afbeelding opslaan of delen", close: "Sluiten" },
  en: { title: "QR code of {name}", hint: "Let the student scan this with their bank app, or send them the picture.", amount: "Amount", holder: "Name", iban: "Account", note: "Reference", save: "Save or share the picture", close: "Close" },
  ru: { title: "QR-код: {name}", hint: "Ученик сканирует его в приложении банка. Или отправьте ему картинку.", amount: "Сумма", holder: "Получатель", iban: "Счёт", note: "Описание платежа", save: "Сохранить или отправить", close: "Закрыть" },
};

// The picture that is sent to the student: the code with the same details below it. In the
// language of the bank transfer (Dutch), because it leaves the admin panel.
function picture(matrix, rows) {
  const canvas = document.createElement("canvas");
  const width = 900;
  const unit = Math.floor((width - 160) / matrix.length);
  const side = unit * matrix.length;
  const left = Math.round((width - side) / 2);
  canvas.width = width;
  canvas.height = 80 + side + 50 + rows.length * 84 + 40;
  const c = canvas.getContext("2d");
  c.fillStyle = "#fff";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = "#000";
  matrix.forEach((row, y) => row.forEach((dark, x) => dark && c.fillRect(left + x * unit, 80 + y * unit, unit, unit)));
  rows.forEach(([label, value], i) => {
    const y = 80 + side + 50 + i * 84;
    c.font = "24px Arial, sans-serif";
    c.fillStyle = "#5c5c63";
    c.fillText(label, 80, y + 24);
    c.font = "bold 34px Arial, sans-serif";
    c.fillStyle = "#000";
    c.fillText(value, 80, y + 62, width - 160);
  });
  return new Promise((resolve) => { canvas.toBlob(resolve, "image/png"); });
}

export default function PayCodeDialog({ lang, member, requests, settings, onClose }) {
  const x = TEXT[lang] || TEXT.nl;
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const { amount } = dueFor(member.id, requests, settings);
  const holder = bankText(settings.holder);
  const note = payNote(member);
  const matrix = useMemo(() => qrMatrix(transferCode({ iban: settings.iban, holder, amount, text: note })), [settings.iban, holder, amount, note]);
  const size = matrix.length + 8;
  const rows = (t, l) => [[t.amount, euro(amount, l)], [t.note, note], [t.holder, holder], [t.iban, showIban(settings.iban)]];
  useEffect(() => { dialog.current.showModal(); }, []);

  const save = async () => {
    setBusy(true);
    const blob = await picture(matrix, rows(TEXT.nl, "nl"));
    const name = `QR ${note}.png`;
    const file = new File([blob], name, { type: "image/png" });
    try {
      if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10000);
      }
    } catch (_err) {
      // the share window was closed
    }
    setBusy(false);
  };

  return (
    <dialog ref={dialog} className="adm-qr" aria-label={x.title.replace("{name}", member.full_name)} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div>
        <header>
          <h4>{x.title.replace("{name}", member.full_name)}</h4>
          <button type="button" className="icon-btn" aria-label={x.close} onClick={onClose}><X size={20} aria-hidden="true" /></button>
        </header>
        <svg viewBox={`-4 -4 ${size} ${size}`} role="img" aria-label={x.title.replace("{name}", member.full_name)} shapeRendering="crispEdges"><rect x="-4" y="-4" width={size} height={size} fill="#fff" /><path d={qrPath(matrix)} fill="#000" /></svg>
        <dl>{rows(x, lang).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <p className="adm-hint">{x.hint}</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={save}><Download size={18} aria-hidden="true" />{x.save}</button>
      </div>
    </dialog>
  );
}
