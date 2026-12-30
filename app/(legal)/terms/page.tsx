import { A, Legal, List, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Syarat Layanan" };
export default function Page() {
  return (
    <Legal title="Syarat Layanan" updated="30 Desember 2026">
      <p>Syarat ini adalah perjanjian antara Anda dan {company.name} (&ldquo;kami&rdquo;) tentang penggunaan Finance Business Manager. Dengan membuat akun, Anda menyetujui syarat ini.</p>
      <Part title="1. Layanan"><p>Finance Business Manager membantu Anda mencatat pemasukan, pengeluaran, kas, utang, piutang, dan aset, lalu membuat laporan dari catatan itu. Fitur yang tersedia bergantung pada paket Anda, seperti tertera di <A href="/pricing">halaman harga</A>.</p></Part>
      <Part title="2. Akun"><List items={[
        "Anda berusia minimal 18 tahun, atau memakai layanan ini dengan persetujuan orang tua atau wali.",
        "Data pendaftaran Anda benar, dan email Anda bisa dihubungi.",
        "Anda menjaga kerahasiaan kata sandi dan bertanggung jawab atas kegiatan di akun Anda. Segera hubungi kami jika akun dipakai tanpa izin.",
        "Jika Anda mengundang karyawan, Anda yang menentukan hak aksesnya dan mencabutnya saat tidak diperlukan lagi.",
      ]} /></Part>
      <Part title="3. Paket dan pembayaran"><List items={[
        "Paket berbayar berlaku satu bulan untuk setiap pembayaran, mencakup semua bisnis milik Anda, dan tidak diperpanjang otomatis.",
        "Jumlah yang Anda bayar adalah total yang tertera di halaman checkout. Pembayaran diproses oleh Midtrans.",
        "Paket aktif setelah Midtrans mengonfirmasi pembayaran.",
        "Saat upgrade, sisa masa paket lama diperhitungkan ke pembayaran baru.",
        "Perubahan harga tidak memengaruhi masa paket yang sudah dibayar.",
        "Setelah paket berakhir, akun kembali ke paket Free. Catatan Anda tetap bisa dibaca, tetapi fitur berbayar berhenti sampai Anda memperpanjang.",
      ]} /><p>Pembayaran tidak dapat dikembalikan, seperti dijelaskan dalam <A href="/refunds">Kebijakan Refund</A>.</p></Part>
      <Part title="4. Data Anda"><p>Catatan keuangan yang Anda masukkan tetap milik Anda. Anda mengizinkan kami menyimpan dan memprosesnya hanya untuk menjalankan layanan. Pengolahan data pribadi dijelaskan dalam <A href="/privacy">Kebijakan Privasi</A>.</p><p>Jika Anda memasukkan data pelanggan, pemasok, atau karyawan, pastikan Anda berhak memakai data tersebut.</p></Part>
      <Part title="5. Penggunaan yang dilarang"><List items={[
        "Memakai layanan untuk kegiatan yang melanggar hukum, termasuk pencucian uang dan pemalsuan catatan.",
        "Mencoba membuka data milik pengguna lain, melewati batas paket, atau mengganggu sistem.",
        "Mengunggah berkas berbahaya atau isi yang melanggar hak orang lain.",
        "Menjual kembali akses layanan tanpa izin tertulis dari kami.",
      ]} /></Part>
      <Part title="6. Laporan dan asisten AI"><p>Laporan dihitung dari catatan yang Anda masukkan, jadi ketepatannya bergantung pada catatan itu. Aplikasi tidak menghitung penyusutan aset.</p><p>Asisten AI bisa keliru. Periksa jawabannya sebelum mengambil keputusan. Layanan ini bukan nasihat akuntansi, pajak, atau hukum. Untuk pelaporan resmi, konsultasikan dengan akuntan atau konsultan pajak.</p></Part>
      <Part title="7. Ketersediaan layanan"><p>Kami berusaha menjaga layanan tetap berjalan, tetapi gangguan dan pemeliharaan bisa terjadi. Unduh laporan penting secara berkala jika paket Anda menyediakan ekspor.</p></Part>
      <Part title="8. Penangguhan dan penghentian"><p>Anda bisa berhenti memakai layanan kapan saja dan meminta akun dihapus melalui <A href="/contact">kontak kami</A>.</p><p>Kami bisa menangguhkan akun yang melanggar syarat ini atau membahayakan pengguna lain. Kami memberi tahu alasannya, dan Anda bisa mengajukan keberatan. Jika kami menghentikan layanan ini, kami memberi tahu Anda paling lambat 30 hari sebelumnya, dan paket yang sudah dibayar tetap berjalan sampai masa berlakunya habis.</p></Part>
      <Part title="9. Tanggung jawab"><p>Sejauh diizinkan hukum, kami tidak bertanggung jawab atas kerugian tidak langsung, seperti kehilangan keuntungan, atau kerugian akibat catatan yang salah dimasukkan. Ketentuan ini tidak menghapus hak Anda menurut peraturan perlindungan konsumen, dan tidak berlaku untuk kesengajaan atau kelalaian berat dari pihak kami.</p></Part>
      <Part title="10. Perubahan syarat"><p>Kami bisa memperbarui syarat ini. Untuk perubahan penting, kami memberi tahu Anda lewat email atau di dalam aplikasi paling lambat 14 hari sebelum berlaku. Jika tidak setuju, Anda bisa berhenti memakai layanan sebelum tanggal itu.</p></Part>
      <Part title="11. Hukum dan penyelesaian sengketa"><p>Syarat ini tunduk pada hukum Republik Indonesia. Sengketa diselesaikan dulu secara musyawarah. Jika tidak tercapai kesepakatan, sengketa diselesaikan melalui Badan Penyelesaian Sengketa Konsumen atau pengadilan yang berwenang.</p></Part>
    </Legal>
  );
}
