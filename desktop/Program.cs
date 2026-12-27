using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Zuvo")]
[assembly: AssemblyProduct("Zuvo")]
[assembly: AssemblyVersion("0.1.0")]
[assembly: AssemblyFileVersion("0.1.0")]

// Compiled with the csc.exe that ships with Windows, which only accepts C# 5.
internal static class Program
{
    [STAThread]
    private static void Main()
    {
        bool first;
        using (var running = new Mutex(true, "Zuvo-running", out first))
        using (var showRequest = new EventWaitHandle(false, EventResetMode.AutoReset, "Zuvo-show"))
        {
            // Two windows would mean two timers, so a second launch shows the first one.
            if (!first) { showRequest.Set(); return; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new ZuvoWindow(showRequest));
        }
    }
}

internal sealed class ZuvoWindow : Form
{
    // Never resolved on the network: WebView2 serves this host from the app folder.
    private const string Host = "zuvo.example";
    private readonly WebView2 view = new WebView2();

    public ZuvoWindow(EventWaitHandle showRequest)
    {
        Text = "Zuvo";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode = AutoScaleMode.Dpi;
        AutoScaleDimensions = new SizeF(96, 96);
        ClientSize = new Size(1080, 760);
        MinimumSize = new Size(420, 560);
        StartPosition = FormStartPosition.CenterScreen;
        BackColor = Color.FromArgb(0x14, 0x13, 0x1a);
        view.DefaultBackgroundColor = BackColor;
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        Shown += async (sender, args) =>
        {
            try { await Open(); }
            catch (Exception ex)
            {
                MessageBox.Show(this, "Não foi possível abrir o Zuvo. Confirma que o Microsoft Edge WebView2 Runtime está instalado.\n\n" + ex.Message,
                    "Zuvo", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Close();
            }
        };
        ThreadPool.RegisterWaitForSingleObject(showRequest, (state, timedOut) =>
        {
            try { if (IsHandleCreated && !IsDisposed) BeginInvoke(new Action(BringForward)); }
            catch (InvalidOperationException) { /* The window closed in the meantime. */ }
        }, null, Timeout.Infinite, false);
    }

    private async System.Threading.Tasks.Task Open()
    {
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Zuvo");
        var environment = await CoreWebView2Environment.CreateAsync(null, data);
        await view.EnsureCoreWebView2Async(environment);
        var core = view.CoreWebView2;
        core.Settings.AreDevToolsEnabled = false;
        core.Settings.AreDefaultContextMenusEnabled = false;
        core.Settings.AreBrowserAcceleratorKeysEnabled = false; // F5 would lose the running timer
        core.Settings.IsStatusBarEnabled = false;
        core.SetVirtualHostNameToFolderMapping(Host, Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app"), CoreWebView2HostResourceAccessKind.Deny);
        core.NavigationStarting += (sender, args) => { if (!args.Uri.StartsWith("https://" + Host + "/")) args.Cancel = true; };
        core.NewWindowRequested += (sender, args) => { args.Handled = true; };
        core.DocumentTitleChanged += (sender, args) => { Text = core.DocumentTitle; };
        core.WebMessageReceived += (sender, args) => { if (args.TryGetWebMessageAsString() == "zuvo:attention") Flash(); };
        core.Navigate("https://" + Host + "/index.html");
    }

    private void BringForward()
    {
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        TopMost = true;
        TopMost = false;
        Activate();
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct FlashInfo { public uint Size; public IntPtr Window; public uint Flags; public uint Count; public uint Timeout; }

    [DllImport("user32.dll")]
    private static extern bool FlashWindowEx(ref FlashInfo info);

    /// <summary>Flashes the taskbar button until the window is brought forward.</summary>
    private void Flash()
    {
        if (ActiveForm == this) return;
        var info = new FlashInfo { Window = Handle, Flags = 2 | 12, Count = uint.MaxValue };
        info.Size = (uint)Marshal.SizeOf(info);
        FlashWindowEx(ref info);
    }
}
