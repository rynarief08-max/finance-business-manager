import { A, Legal, List, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Kebijakan Refund" };
export default function Page() {
  return (
    <Legal title="Kebijakan Refund" updated="30 Desember 2026">
      <p>Semua pembayaran paket bersifat final dan tidak dapat dikembalikan. Ini berlaku untuk pembelian pertama, perpanjangan, dan upgrade.</p>
      <Part title="Sebelum membeli"><List items={[
        "Coba dulu paket Free atau bisnis contoh di dalam aplikasi.",
        <>Bandingkan isi setiap paket di <A href="/pricing">halaman harga</A>.</>,
        "Periksa nama paket dan total pembayaran di halaman checkout.",
      ]} /></Part>
      <Part title="Jika Anda berhenti di tengah masa paket"><p>Paket tetap bisa dipakai sampai masa berlakunya habis. Sisa harinya tidak diuangkan. Setelah itu akun kembali ke paket Free, dan catatan keuangan Anda tidak dihapus.</p><p>Paket tidak diperpanjang otomatis, jadi Anda tidak akan ditagih lagi kecuali Anda membayar perpanjangan sendiri.</p></Part>
      <Part title="Jika ada masalah pembayaran"><p>Jika pembayaran berhasil tetapi paket belum aktif, atau tagihan Anda tidak sesuai, kirim email ke <A href={`mailto:${company.email}?subject=Masalah%20pembayaran`}>{company.email}</A> dengan nomor invoice Anda. Nomornya ada di halaman Subscription. Kami menjawab paling lambat 3 hari kerja dan memeriksa masalahnya bersama Anda.</p></Part>
      <Part title="Hak Anda sebagai konsumen"><p>Kebijakan ini tidak menghapus hak Anda menurut peraturan perlindungan konsumen yang berlaku.</p></Part>
    </Legal>
  );
}
