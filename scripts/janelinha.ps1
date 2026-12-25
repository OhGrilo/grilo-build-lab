# PQP: janelinha de preço. O item copiado com Ctrl+C dentro do jogo aparece avaliado por cima da tela.
# Não aperta tecla, não lê a memória nem a tela do jogo. Lê a área de transferência uma vez por cópia, e só com o jogo na frente.
param([int]$Porta = 5173, [int]$Pai = 0, [string]$Teste = '')
$ErrorActionPreference = 'Stop'
Add-Type -ReferencedAssemblies System.Windows.Forms, System.Drawing, System.Web.Extensions -TypeDefinition @'
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Drawing.Drawing2D; using System.Net; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Web.Script.Serialization; using System.Windows.Forms;
public class Janelinha : Form {
  [DllImport("user32.dll")] static extern bool AddClipboardFormatListener(IntPtr h);
  [DllImport("user32.dll")] static extern bool RemoveClipboardFormatListener(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  readonly int porta, pai; readonly System.Windows.Forms.Timer some = new System.Windows.Forms.Timer(), vigia = new System.Windows.Forms.Timer();
  Dictionary<string, object> item; int vez = 0; Point onde; Rectangle botao = Rectangle.Empty;
  public Janelinha(int porta, int pai) {
    this.porta = porta; this.pai = pai; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; StartPosition = FormStartPosition.Manual; DoubleBuffered = true; Text = "PQP";
    AutoScaleMode = AutoScaleMode.None; BackColor = Color.FromArgb(18, 18, 22); Size = new Size(380, 150);
    some.Interval = 7000; some.Tick += delegate { if (Bounds.Contains(Cursor.Position)) return; some.Stop(); Hide(); };
    vigia.Interval = 3000; vigia.Tick += delegate { try { if (Process.GetProcessById(pai).HasExited) Application.Exit(); } catch { Application.Exit(); } }; if (pai > 0) vigia.Start();
    MouseClick += delegate(object s, MouseEventArgs e) { if (item != null && botao.Contains(e.Location)) Mandar("/api/abrir", new Dictionary<string, object> { { "link", item["link"] } }, null); some.Stop(); vez++; Hide(); };
  }
  protected override bool ShowWithoutActivation { get { return true; } }
  // por cima do jogo, sem tirar o foco dele e sem aparecer no Alt+Tab
  protected override CreateParams CreateParams { get { CreateParams c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x00000008 | 0x00000080; return c; } }
  protected override void SetVisibleCore(bool v) { if (!IsHandleCreated) { CreateHandle(); AddClipboardFormatListener(Handle); v = false; } base.SetVisibleCore(v); }
  protected override void OnFormClosed(FormClosedEventArgs e) { RemoveClipboardFormatListener(Handle); base.OnFormClosed(e); }
  static bool JogoNaFrente() { try { uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); return Process.GetProcessById((int)pid).ProcessName.StartsWith("PathOfExile", StringComparison.OrdinalIgnoreCase); } catch { return false; } }
  protected override void WndProc(ref Message m) { if (m.Msg == 0x031D) Copiou(); base.WndProc(ref m); }
  void Copiou() {
    if (!JogoNaFrente()) return; string t = null;
    try { if (Clipboard.ContainsText()) t = Clipboard.GetText(TextDataFormat.UnicodeText); } catch { return; }
    if (string.IsNullOrEmpty(t) || t.Length > 6000) return; int eu = ++vez;
    Mandar("/api/olhar", new Dictionary<string, object> { { "texto", t } }, delegate(string r) { if (eu != vez) return; Dictionary<string, object> d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(r); if (d == null || !d.ContainsKey("aviso")) return; bool falta = d.ContainsKey("buscar") && true.Equals(d["buscar"]); if (falta) d["preco"] = "buscando preço…"; Mostrar(d, falta);
      if (falta) Mandar("/api/preco", new Dictionary<string, object> { { "texto", t } }, delegate(string r2) { if (eu != vez) return; Dictionary<string, object> f = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(r2); if (f != null && f.ContainsKey("aviso")) Mostrar(f, false); }); });
  }
  void Mandar(string rota, Dictionary<string, object> corpo, Action<string> pronto) {
    ThreadPool.QueueUserWorkItem(delegate {
      try { using (WebClient w = new WebClient()) { w.Proxy = null; w.Encoding = Encoding.UTF8; w.Headers["Content-Type"] = "application/json"; w.Headers["Origin"] = "http://127.0.0.1:" + porta;
        string r = w.UploadString("http://127.0.0.1:" + porta + rota, new JavaScriptSerializer().Serialize(corpo)); if (pronto != null) BeginInvoke(pronto, r); } } catch { }
    });
  }
  string De(string k) { object v; return item != null && item.TryGetValue(k, out v) && v != null ? v.ToString() : ""; }
  public void Preparar(Dictionary<string, object> d) { item = d; using (Graphics g = CreateGraphics()) Height = Desenhar(g, false); }
  void Mostrar(Dictionary<string, object> d, bool espera) {
    // a resposta com o preço entra no lugar da primeira, sem a janelinha pular atrás do mouse
    Preparar(d); Point c = Visible && !espera ? onde : Cursor.Position; onde = c; Rectangle t = Screen.FromPoint(c).WorkingArea;
    Location = new Point(Math.Max(t.Left, c.X + 28 + Width > t.Right ? c.X - 28 - Width : c.X + 28), Math.Max(t.Top, Math.Min(c.Y - 20, t.Bottom - Height)));
    Invalidate(); if (!Visible) Show(); some.Stop(); some.Interval = espera ? 45000 : 9000; some.Start();
  }
  protected override void OnPaint(PaintEventArgs e) { if (item != null) Desenhar(e.Graphics, true); }
  int Desenhar(Graphics g, bool pinta) {
    string a = De("aviso"); Color cor = a == "leva" ? Color.FromArgb(60, 190, 110) : a == "larga" ? Color.FromArgb(215, 75, 70) : Color.FromArgb(235, 180, 50);
    g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit; g.SmoothingMode = SmoothingMode.AntiAlias; int x = 18, larg = Width - 32, y = 10;
    using (Font grande = new Font("Segoe UI", 24, FontStyle.Bold, GraphicsUnit.Pixel)) using (Font meio = new Font("Segoe UI", 15, FontStyle.Bold, GraphicsUnit.Pixel)) using (Font normal = new Font("Segoe UI", 14, GraphicsUnit.Pixel)) using (SolidBrush bc = new SolidBrush(cor)) using (SolidBrush cinza = new SolidBrush(Color.FromArgb(200, 200, 205))) {
      if (pinta) { g.FillRectangle(bc, 0, 0, 6, Height); g.DrawString(De("titulo"), grande, bc, x - 3, y); string p = De("preco"); SizeF m = g.MeasureString(p, meio); g.DrawString(p, meio, Brushes.White, Width - m.Width - 12, y + 7); }
      y += 36; SizeF n = g.MeasureString(De("nome"), meio, larg); if (pinta) g.DrawString(De("nome"), meio, Brushes.White, new RectangleF(x, y, larg, n.Height + 2)); y += (int)n.Height + 4;
      SizeF q = g.MeasureString(De("porque"), normal, larg); if (pinta) g.DrawString(De("porque"), normal, cinza, new RectangleF(x, y, larg, q.Height + 2)); y += (int)q.Height + 8;
      if (De("link") != "") { botao = new Rectangle(x, y, 190, 28); if (pinta) { using (SolidBrush f = new SolidBrush(Color.FromArgb(50, 50, 60))) g.FillRectangle(f, botao); g.DrawString("Abrir no site", normal, Brushes.White, x + 12, y + 4); } y += 34; } else botao = Rectangle.Empty;
    }
    return y + 6;
  }
  public static void Rodar(int porta, int pai) { SetProcessDPIAware(); Application.EnableVisualStyles(); Application.Run(new Janelinha(porta, pai)); }
  // só para teste: desenha num arquivo, sem mostrar nada na tela
  public static void Retrato(string json, string arq) {
    using (Janelinha j = new Janelinha(0, 0)) { j.CreateHandle(); j.Preparar(new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json)); using (Bitmap b = new Bitmap(j.Width, j.Height)) { using (Graphics g = Graphics.FromImage(b)) { g.Clear(j.BackColor); j.Desenhar(g, true); } b.Save(arq); } }
  }
}
'@
if ($Teste) { [Janelinha]::Retrato([IO.File]::ReadAllText($Teste, [Text.Encoding]::UTF8), "$Teste.png"); exit 0 }
[Janelinha]::Rodar($Porta, $Pai)
