using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DrawingPractice
{
    internal sealed class Studio : Form
    {
        private const string Origin = "https://drawingpractice.example";
        private readonly WebView2 browser = new WebView2 { Dock = DockStyle.Fill };

        private Studio()
        {
            Text = "드로잉 프랙티스";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            ClientSize = new Size(1160, 780);
            StartPosition = FormStartPosition.CenterScreen;
            Controls.Add(browser);
            Shown += OpenStudio;
        }

        private async void OpenStudio(object sender, EventArgs args)
        {
            try
            {
                string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "DrawingPractice", "WebView2");
                var environment = await CoreWebView2Environment.CreateAsync(null, data);
                await browser.EnsureCoreWebView2Async(environment);
                var core = browser.CoreWebView2;
                core.SetVirtualHostNameToFolderMapping("drawingpractice.example",
                    Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "studio"),
                    CoreWebView2HostResourceAccessKind.Deny);
                core.NavigationStarting += (s, e) => {
                    var uri = new Uri(e.Uri);
                    if (uri.GetLeftPart(UriPartial.Authority) == Origin)
                    {
                        if (uri.AbsolutePath == "/")
                        {
                            e.Cancel = true;
                            core.Navigate(Origin + "/index.html" + uri.Query + uri.Fragment);
                        }
                        return;
                    }
                    e.Cancel = true;
                    if (e.IsUserInitiated) OpenExternal(uri);
                };
                core.NewWindowRequested += (s, e) => {
                    e.Handled = true;
                    if (e.IsUserInitiated) OpenExternal(new Uri(e.Uri));
                };
                core.Navigate(Origin + "/index.html");
            }
            catch (WebView2RuntimeNotFoundException)
            {
                if (MessageBox.Show("이 앱에는 Microsoft Edge WebView2 런타임이 필요합니다. Microsoft 다운로드 페이지를 열까요?",
                    Text, MessageBoxButtons.YesNo) == DialogResult.Yes)
                    OpenExternal(new Uri("https://developer.microsoft.com/microsoft-edge/webview2/"));
                Close();
            }
            catch (Exception error)
            {
                MessageBox.Show("작업실을 열 수 없습니다.\n" + error.Message, Text);
                Close();
            }
        }

        private static void OpenExternal(Uri uri)
        {
            if (uri.Scheme == Uri.UriSchemeHttps)
                Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
        }

        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Studio());
        }
    }
}
