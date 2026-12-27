using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("Zuvo")]
[assembly: AssemblyProduct("Zuvo")]
[assembly: AssemblyVersion("0.5.1")]
[assembly: AssemblyFileVersion("0.5.1")]

// Compiled with the csc.exe that ships with Windows, which only accepts C# 5.
internal static class Program
{
    [STAThread]
    private static void Main()
    {
        ZuvoWindow window;
        bool first;
        using (var running = new Mutex(true, "Zuvo-running", out first))
        using (var showRequest = new EventWaitHandle(false, EventResetMode.AutoReset, "Zuvo-show"))
        {
            // Two windows would mean two timers, so a second launch shows the first one.
            if (!first) { showRequest.Set(); return; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            window = new ZuvoWindow(showRequest);
            Application.Run(window);
        }
        if (window.InstallerPath == null) return;
        // Only now, because the installer refuses to start while the Mutex above exists.
        try { Updater.Install(window.InstallerPath, window.InstallerLanguage); }
        catch (Exception ex)
        {
            Updater.Log(ex);
            MessageBox.Show("The update could not be installed.\n\n" + ex.Message, "Zuvo", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}

internal sealed class ZuvoWindow : Form
{
    // Never resolved on the network: WebView2 serves this host from the app folder.
    private const string Host = "zuvo.example";
    private readonly WebView2 view = new WebView2();
    private bool mini, placing;
    private Rectangle normalBounds, miniBounds;
    private FormWindowState normalState;
    private Update available;
    private bool updating;

    /// <summary>Set when the window closed in order to install an update.</summary>
    internal string InstallerPath { get; private set; }
    internal string InstallerLanguage { get; private set; }

    public ZuvoWindow(EventWaitHandle showRequest)
    {
        Text = "Zuvo";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        var screen = Screen.PrimaryScreen.WorkingArea;
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleMode = AutoScaleMode.None;
        SetMinimumSize();
        Size = new Size(Math.Min(Scaled(1120), screen.Width), Math.Min(Scaled(840), screen.Height));
        ApplyTheme();
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        Shown += async (sender, args) =>
        {
            try { await Open(); }
            catch (Exception ex)
            {
                MessageBox.Show(this, "Zuvo could not open. Check that the Microsoft Edge WebView2 Runtime is installed.\n\n" + ex.Message,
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

    private async Task Open()
    {
        string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Zuvo");
        // Without this the keyboard's media keys would pause a sound behind the app's back.
        var options = new CoreWebView2EnvironmentOptions("--disable-features=HardwareMediaKeyHandling");
        var environment = await CoreWebView2Environment.CreateAsync(null, data, options);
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
        core.WebMessageReceived += async (sender, args) =>
        {
            string message = args.TryGetWebMessageAsString();
            if (message == "zuvo:attention") Flash();
            else if (message == "zuvo:mini:on") SetMini(true);
            else if (message == "zuvo:mini:off") SetMini(false);
            else if (message == "zuvo:update:start") await CheckForUpdates(false);
            else if (message == "zuvo:update:check") await CheckForUpdates(true);
            else if (message == "zuvo:update:install:en" || message == "zuvo:update:install:pt") await InstallUpdate(message.Substring(message.Length - 2));
            else if (message == "zuvo:releases") OpenReleases();
        };
        core.Navigate("https://" + Host + "/index.html");
        Updater.CleanUp();
    }

    /// <summary>The page has the texts, so it only gets the state: checking, latest, available, downloading, failed, checkFailed or idle.</summary>
    private void Publish(string state, int percent = 0)
    {
        if (IsDisposed || Disposing || view.CoreWebView2 == null) return;
        view.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(new
        {
            update = state, percent = percent, installed = Updater.Current.ToString(), version = available == null ? null : available.Version.ToString(),
        }));
    }

    private async Task CheckForUpdates(bool manual)
    {
        if (updating) return;
        updating = true;
        Publish("checking");
        try
        {
            available = await Updater.Check();
            Publish(available == null ? "latest" : "available");
        }
        catch (Exception ex)
        {
            Updater.Log(ex);
            Publish(manual ? "checkFailed" : "idle"); // starting offline is normal, so it stays quiet
        }
        finally { updating = false; }
    }

    private async Task InstallUpdate(string language)
    {
        if (updating || available == null) return;
        updating = true;
        Publish("downloading");
        int shown = 0;
        try
        {
            string path = await Updater.Download(available, percent =>
            {
                if (percent == shown) return;
                shown = percent;
                Publish("downloading", percent);
            });
            if (IsDisposed || Disposing) return;
            InstallerLanguage = language;
            InstallerPath = path;
            Close();
        }
        catch (Exception ex)
        {
            Updater.Log(ex);
            Publish("failed");
        }
        finally { updating = false; }
    }

    private static void OpenReleases()
    {
        try { Process.Start(new ProcessStartInfo(Updater.ReleasesPage) { UseShellExecute = true }); }
        catch (Exception ex) { Updater.Log(ex); }
    }

    /// <summary>Switches to a small window that stays above the others, and back to the previous size and place.</summary>
    private void SetMini(bool on)
    {
        if (on == mini) return;
        mini = on;
        if (on)
        {
            normalState = WindowState;
            normalBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            if (miniBounds.IsEmpty)
            {
                var area = Screen.FromControl(this).WorkingArea;
                var size = new Size(Scaled(320), Scaled(400));
                miniBounds = new Rectangle(area.Right - size.Width - Scaled(16), area.Bottom - size.Height - Scaled(16), size.Width, size.Height);
            }
            Place(miniBounds);
        }
        else
        {
            miniBounds = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
            WindowState = FormWindowState.Normal;
            Place(normalBounds);
            WindowState = normalState;
        }
        MaximizeBox = !on;
        TopMost = on;
    }

    /// <summary>Paints the title bar with the page's background, which follows the Windows light or dark mode.</summary>
    private void ApplyTheme()
    {
        object light = Registry.GetValue(@"HKEY_CURRENT_USER\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme", 1);
        bool dark = light is int && (int)light == 0;
        // Same values as --bg and --muted in styles.css.
        BackColor = dark ? Color.FromArgb(0x14, 0x13, 0x1a) : Color.FromArgb(0xee, 0xed, 0xf2);
        view.DefaultBackgroundColor = BackColor;
        SetFrame(DarkMode, dark ? 1 : 0);
        SetFrame(BorderColor, ColorTranslator.ToWin32(BackColor));
        SetFrame(CaptionColor, ColorTranslator.ToWin32(BackColor));
        SetFrame(TextColor, ColorTranslator.ToWin32(dark ? Color.FromArgb(0xa5, 0xa1, 0xb3) : Color.FromArgb(0x5f, 0x5b, 0x6e)));
    }

    // The colours need Windows 11. Windows 10 ignores them and only gets the dark or light bar.
    private const int DarkMode = 20, BorderColor = 34, CaptionColor = 35, TextColor = 36;

    private void SetFrame(int attribute, int value) { DwmSetWindowAttribute(Handle, attribute, ref value, sizeof(int)); }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr window, int attribute, ref int value, int size);

    private void Place(Rectangle bounds)
    {
        MinimumSize = Size.Empty;
        placing = true;
        Bounds = bounds;
        placing = false;
        SetMinimumSize();
    }

    private void SetMinimumSize()
    {
        MinimumSize = mini ? new Size(Scaled(240), Scaled(290)) : new Size(Scaled(420), Scaled(560));
    }

    /// <summary>Keeps the apparent size when the window is dragged to a screen with another scale.</summary>
    protected override void WndProc(ref Message m)
    {
        const int WM_SETTINGCHANGE = 0x001A, WM_DPICHANGED = 0x02E0;
        base.WndProc(ref m);
        if (m.Msg == WM_SETTINGCHANGE && m.LParam != IntPtr.Zero && Marshal.PtrToStringUni(m.LParam) == "ImmersiveColorSet") ApplyTheme();
        // Place() already gives the final size, so Windows' suggestion would scale it twice.
        if (m.Msg != WM_DPICHANGED || placing) return;
        var r = (WindowRect)Marshal.PtrToStructure(m.LParam, typeof(WindowRect));
        MinimumSize = Size.Empty;
        Bounds = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
        SetMinimumSize();
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct WindowRect { public int Left, Top, Right, Bottom; }

    [DllImport("user32.dll")]
    private static extern uint GetDpiForWindow(IntPtr window);

    // Form.DeviceDpi stays at 96 without an app.config, whatever the screen's scale is.
    private int Scaled(int pixels) { return pixels * (int)GetDpiForWindow(Handle) / 96; }

    private void BringForward()
    {
        if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
        TopMost = true;
        TopMost = mini;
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
