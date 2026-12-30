import { A, Legal, List, Part } from "@/components/legal";
import { company } from "@/lib/company";
export const metadata = { title: "Kebijakan Privasi" };
export default function Page() {
  return (
    <Legal title="Kebijakan Privasi" updated="30 Desember 2026">
      <p>{company.name} adalah pengendali data pribadi untuk akun Finance Business Manager. Kami memakai data Anda untuk menjalankan aplikasi. Kami tidak menjual data Anda dan tidak memasang iklan atau pelacak pihak ketiga.</p>
      <Part title="1. Data yang kami kumpulkan"><List items={[
        <><strong>Akun:</strong> nama, email, kata sandi dalam bentuk teracak, serta nomor telepon dan foto profil jika Anda mengisinya.</>,
        <><strong>Bisnis:</strong> nama, alamat, telepon, logo, dan anggota tim beserta hak aksesnya.</>,
        <><strong>Catatan keuangan:</strong> transaksi, rekening, utang, piutang, aset, data pelanggan dan pemasok, serta bukti yang Anda unggah.</>,
        <><strong>Langganan:</strong> paket, invoice, status, dan jenis pembayaran. Nomor kartu dan PIN Anda hanya dimasukkan di halaman Midtrans dan tidak kami terima.</>,
        <><strong>Bantuan dan asisten AI:</strong> isi tiket, pertanyaan, dan jawaban.</>,
        <><strong>Teknis:</strong> log aktivitas, catatan galat, dan alamat IP untuk membatasi percobaan login serta menjaga keamanan.</>,
      ]} /><p>Untuk data pelanggan, pemasok, dan karyawan yang Anda masukkan, Anda yang menentukan tujuannya dan kami memprosesnya atas nama Anda.</p></Part>
      <Part title="2. Tujuan dan dasar pemrosesan"><List items={[
        "Menjalankan akun, pembukuan, laporan, dan paket Anda, sebagai pelaksanaan perjanjian dengan Anda.",
        "Mengirim email verifikasi, reset kata sandi, dan undangan tim, serta pengingat di dalam aplikasi, sebagai bagian dari layanan yang Anda minta.",
        "Mencegah penyalahgunaan dan memperbaiki gangguan, atas dasar kepentingan yang sah untuk menjaga keamanan layanan.",
        "Menyimpan bukti pembayaran, untuk memenuhi kewajiban hukum.",
        "Menjawab pertanyaan lewat asisten AI, atas dasar persetujuan Anda saat mengirim pertanyaan.",
      ]} /></Part>
      <Part title="3. Pihak yang membantu kami"><p>Penyedia berikut menerima data hanya sebanyak yang diperlukan:</p><List items={[
        <><strong>Supabase:</strong> database, login, email akun, dan penyimpanan berkas.</>,
        <><strong>Vercel:</strong> server aplikasi.</>,
        <><strong>Midtrans:</strong> pembayaran. Kami mengirim nama, email, nomor invoice, dan jumlah tagihan.</>,
        <><strong>Anthropic:</strong> asisten AI, hanya saat Anda memakainya. Kami mengirim pertanyaan Anda, percakapan terakhir, nama dan kategori bisnis, serta angka yang diperlukan untuk menjawab. Nama pelanggan atau pemasok bisa ikut terkirim jika Anda bertanya tentang utang atau piutang.</>,
        <><strong>Resend:</strong> email undangan tim, jika fitur itu aktif.</>,
      ]} /><p>Server aplikasi berada di Singapura, dan sebagian penyedia memproses data di negara lain. Kami memilih penyedia yang menerapkan pelindungan data dan mengikat mereka lewat perjanjian layanan mereka.</p><p>Selain itu, kami hanya membuka data jika diwajibkan hukum atau jika Anda memintanya.</p></Part>
      <Part title="4. Siapa yang bisa melihat data bisnis Anda"><p>Hanya orang yang Anda undang, sesuai hak akses yang Anda berikan. Tim kami bisa melihat data akun, daftar bisnis, langganan, pembayaran, dan tiket bantuan. Kami membuka catatan keuangan Anda hanya jika diperlukan untuk memperbaiki masalah atau diwajibkan hukum.</p></Part>
      <Part title="5. Berapa lama data disimpan"><List items={[
        "Data akun dan catatan keuangan disimpan selama akun Anda ada.",
        "Bisnis yang Anda hapus langsung tersembunyi dari aplikasi. Datanya kami hapus permanen jika Anda memintanya atau saat akun Anda dihapus.",
        "Notifikasi dan catatan galat dihapus setelah 90 hari.",
        "Catatan pembayaran disimpan selama diwajibkan peraturan perpajakan.",
      ]} /></Part>
      <Part title="6. Hak Anda"><p>Sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda berhak:</p><List items={[
        "mengetahui, mengakses, dan mendapatkan salinan data Anda;",
        "memperbaiki data yang salah atau tidak lengkap;",
        "menghapus data dan mengakhiri pemrosesannya;",
        "menarik persetujuan, serta menunda atau membatasi pemrosesan;",
        "mendapatkan data dalam format yang bisa dibaca sistem lain;",
        "mengajukan keberatan atas keputusan yang sepenuhnya otomatis, dan menuntut ganti rugi atas pelanggaran.",
      ]} /><p>Kirim permintaan ke <A href={`mailto:${company.email}?subject=Data%20pribadi`}>{company.email}</A> dari email akun Anda. Permintaan akses, perbaikan, dan penarikan persetujuan kami tindak lanjuti paling lambat 3 x 24 jam sejak diterima. Penghapusan akun kami selesaikan paling lambat 30 hari, kecuali untuk catatan yang wajib kami simpan.</p></Part>
      <Part title="7. Keamanan"><p>Koneksi ke aplikasi dienkripsi, dan akses ke setiap bisnis diperiksa di database pada setiap permintaan. Tidak ada sistem yang sepenuhnya aman. Jika terjadi kegagalan pelindungan data yang menyangkut Anda, kami memberi tahu Anda dan lembaga yang berwenang sesuai ketentuan undang-undang.</p></Part>
      <Part title="8. Cookie"><p>Kami hanya memakai cookie yang diperlukan untuk menjaga Anda tetap login dan mengingat bisnis yang terakhir dibuka. Pilihan ukuran menu disimpan di browser Anda.</p></Part>
      <Part title="9. Anak-anak"><p>Layanan ini tidak ditujukan untuk anak di bawah 18 tahun tanpa persetujuan orang tua atau wali.</p></Part>
      <Part title="10. Perubahan"><p>Jika kebijakan ini berubah, kami memberi tahu Anda lewat email atau di dalam aplikasi sebelum perubahan berlaku.</p></Part>
    </Legal>
  );
}
