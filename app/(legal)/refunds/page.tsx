import { A, Legal, List, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Kebijakan Refund" };
export default function Page() {
  return (
    <Legal title="Kebijakan Refund" updated="30 Desember 2026">
      <p>Aplikasi ini dibeli dengan sekali bayar. Pembayaran bersifat final dan tidak dapat dikembalikan.</p>
      <Part title="Sebelum membeli"><List items={[
        <>Baca apa saja yang Anda dapatkan di <A href="/pricing">halaman harga</A>.</>,
        "Periksa total pembayaran di halaman checkout.",
      ]} /></Part>
      <Part title="Jika Anda berhenti memakai aplikasi"><p>Pembayaran tidak dikembalikan jika Anda berhenti memakai aplikasi. Tidak ada tagihan berikutnya, jadi tidak ada yang perlu dibatalkan. Catatan keuangan Anda tidak dihapus kecuali Anda memintanya.</p></Part>
      <Part title="Jika ada masalah pembayaran"><p>Jika pembayaran berhasil tetapi akses penuh belum aktif, atau tagihan Anda tidak sesuai, kirim email ke <A href={`mailto:${company.email}?subject=Masalah%20pembayaran`}>{company.email}</A> dengan nomor invoice Anda. Kami menjawab paling lambat 3 hari kerja dan memeriksa masalahnya bersama Anda.</p></Part>
      <Part title="Hak Anda sebagai konsumen"><p>Kebijakan ini tidak menghapus hak Anda menurut peraturan perlindungan konsumen yang berlaku.</p></Part>
    </Legal>
  );
}
