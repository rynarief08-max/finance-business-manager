import { A, Legal, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Kontak" };
export default function Page() {
  const rows: [string, React.ReactNode][] = [["Penyelenggara", company.name], ["Alamat", <span key="a" className="whitespace-pre-line">{company.address}</span>], ["Email", <A key="e" href={`mailto:${company.email}`}>{company.email}</A>], ["Telepon atau WhatsApp", <A key="t" href={`tel:${company.phone.replace(/[^\d+]/g, "")}`}>{company.phone}</A>], ...(company.nib ? [["Nomor Induk Berusaha", company.nib] as [string, string]] : [])];
  return (
    <Legal title="Kontak dan pengaduan">
      <p>Hubungi kami untuk pertanyaan, bantuan, atau keluhan tentang Finance Business Manager.</p>
      <dl className="divide-y border-y">{rows.map(([k, v]) => <div key={k} className="grid gap-1 grid-cols-1 py-3 sm:grid-cols-[14rem_1fr]"><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}</dl>
      <Part title="Layanan pengaduan konsumen"><p>Sertakan email akun Anda, nomor invoice jika ada, dan penjelasan singkat masalahnya. Kami membalas paling lambat 3 hari kerja.</p><p>Jika sudah punya akun, Anda juga bisa mengirim tiket dari <A href="/support">Help Center</A> di dalam aplikasi. Jawabannya tersimpan di sana.</p></Part>
    </Legal>
  );
}
