import { A, Legal, List, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Kebijakan Refund" };
export default function Page() {
  return (
    <Legal title="Kebijakan Refund" updated="30 Desember 2026">
      <p>Jika paket berbayar pertama Anda tidak cocok, Anda bisa meminta uang kembali penuh dalam 7 hari sejak pembayaran.</p>
      <Part title="Kapan uang dikembalikan"><List items={[
        "Pembelian paket pertama di akun Anda, jika diminta dalam 7 hari sejak pembayaran.",
        "Pembayaran ganda untuk tagihan yang sama, kapan pun Anda melaporkannya.",
        "Jumlah yang ditarik lebih besar dari yang tertera di halaman checkout. Kami mengembalikan selisihnya.",
        "Pembayaran berhasil, tetapi paket tidak aktif dan kami tidak bisa memperbaikinya.",
      ]} /></Part>
      <Part title="Kapan uang tidak dikembalikan"><p>Perpanjangan, upgrade, dan pembelian berikutnya tidak bisa dikembalikan karena berubah pikiran. Paket tetap bisa dipakai sampai masa berlakunya habis. Hak Anda menurut peraturan perlindungan konsumen tetap berlaku.</p></Part>
      <Part title="Cara meminta refund"><p>Kirim email ke <A href={`mailto:${company.email}?subject=Refund`}>{company.email}</A> dari alamat email akun Anda. Sebutkan nomor invoice dan alasannya. Nomor invoice ada di halaman Subscription.</p><p>Kami menjawab paling lambat 3 hari kerja. Jika disetujui, dana kami kirim paling lambat 14 hari kerja ke metode pembayaran semula. Jika metode itu tidak mendukung refund, dana kami kirim ke rekening bank atas nama Anda.</p></Part>
      <Part title="Setelah refund"><p>Paket dari pembayaran yang dikembalikan penuh berakhir, dan akun Anda kembali ke paket Free. Catatan keuangan Anda tidak dihapus.</p></Part>
      <Part title="Menghentikan paket"><p>Paket tidak diperpanjang otomatis dan tidak ada tagihan berulang. Anda tidak perlu membatalkan apa pun agar tidak ditagih lagi.</p></Part>
    </Legal>
  );
}
