using System;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

class App : Form {
    WebView2 web = new WebView2();
    [STAThread] static void Main() {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new App());
    }
    public App() {
        Text = "Boom With Friend · 爆弹小队";
        Width = 1180; Height = 850;
        MinimumSize = new System.Drawing.Size(380,640);
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        web.Dock = DockStyle.Fill;
        Controls.Add(web);
        Shown += Start;
    }
    async void Start(object sender, EventArgs args) {
        try {
            string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"BoomWithFriend","Profile");
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            await web.EnsureCoreWebView2Async(env);
            var core = web.CoreWebView2;
            core.Settings.AreDevToolsEnabled = false;
            core.Settings.AreHostObjectsAllowed = false;
            core.SetVirtualHostNameToFolderMapping("boom.localhost",Path.Combine(Application.StartupPath,"web"),CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (s,e) => { e.Cancel = !e.Uri.StartsWith("http://boom.localhost/"); };
            core.NewWindowRequested += (s,e) => { e.Handled=true; };
            core.Navigate("http://boom.localhost/index.html");
        } catch (Exception) {
            MessageBox.Show("无法启动，请安装 Microsoft Edge WebView2 运行时并检查应用目录。"); Close();
        }
    }
}
