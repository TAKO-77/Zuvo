using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

internal sealed class Update
{
    public Version Version;
    public string Url, Digest;
    public long Size;
}

/// <summary>Finds, downloads and verifies new versions. Only stable releases of the official repository are used.</summary>
internal static class Updater
{
    internal const string ReleasesPage = "https://github.com/TAKO-77/Zuvo/releases/latest";
    private const string Api = "https://api.github.com/repos/TAKO-77/Zuvo/releases/latest";
    private const string Downloads = "https://github.com/TAKO-77/Zuvo/releases/download/";
    private const string Installer = "ZuvoSetup.exe", FolderPrefix = "Zuvo-Update-";

    internal static Version Current { get { return Normalize(typeof(Updater).Assembly.GetName().Version); } }

    /// <summary>Returns null when the installed version is the latest.</summary>
    internal static async Task<Update> Check()
    {
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        using (var client = NewClient())
        {
            client.Headers[HttpRequestHeader.Accept] = "application/vnd.github+json";
            // WebClient ignores its timeout in asynchronous calls.
            var request = client.DownloadStringTaskAsync(Api);
            if (await Task.WhenAny(request, Task.Delay(15000)) != request) client.CancelAsync();
            return Parse(await request, Current.ToString());
        }
    }

    internal static async Task<string> Download(Update update, Action<int> progress)
    {
        string folder = Path.Combine(Path.GetTempPath(), FolderPrefix + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        string path = Path.Combine(folder, Installer);
        try
        {
            using (var client = NewClient())
            {
                long received = 0;
                client.DownloadProgressChanged += (sender, args) =>
                {
                    received = args.BytesReceived;
                    progress((int)Math.Min(100, received * 100 / update.Size));
                };
                var request = client.DownloadFileTaskAsync(update.Url, path);
                while (!request.IsCompleted)
                {
                    long before = received;
                    await Task.WhenAny(request, Task.Delay(30000));
                    if (!request.IsCompleted && received == before) client.CancelAsync(); // stalled
                }
                await request;
            }
            await Task.Run(() => Validate(path, update.Size, update.Digest));
            return path;
        }
        catch
        {
            Delete(folder);
            throw;
        }
    }

    /// <summary>Installs over the running copy, showing only the progress, and opens Zuvo again. Call it once Zuvo has closed.</summary>
    internal static void Install(string path, string language)
    {
        string folder = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
        string arguments = "/SILENT /NORESTART /RELAUNCH /LANG=" + language + " /DIR=\"" + folder + "\"";
        Process.Start(new ProcessStartInfo(path) { UseShellExecute = true, Arguments = arguments });
    }

    /// <summary>Removes the installers of earlier updates.</summary>
    internal static void CleanUp()
    {
        try { foreach (string folder in Directory.GetDirectories(Path.GetTempPath(), FolderPrefix + "*")) Delete(folder); }
        catch (Exception ex) { Log(ex); }
    }

    internal static void Log(Exception error)
    {
        try
        {
            string folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Zuvo");
            Directory.CreateDirectory(folder);
            string path = Path.Combine(folder, "updates.log");
            // Starting offline every day must not make the file grow for ever.
            if (File.Exists(path) && new FileInfo(path).Length > 262144) File.WriteAllText(path, "");
            File.AppendAllText(path, DateTime.UtcNow.ToString("o") + " " + error.GetType().Name + ": " + error.Message + Environment.NewLine);
        }
        catch { /* A failed log must not stop the app. */ }
    }

    private static WebClient NewClient()
    {
        var client = new WebClient();
        client.Headers[HttpRequestHeader.UserAgent] = "Zuvo-Updater"; // GitHub refuses requests without one
        return client;
    }

    private static void Delete(string folder)
    {
        try { Directory.Delete(folder, true); }
        catch { /* Still in use: the next start tries again. */ }
    }

    private static Version Normalize(Version v) { return new Version(v.Major, v.Minor, Math.Max(0, v.Build)); }

    private static Update Parse(string json, string installed)
    {
        var release = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(json);
        if (release == null) throw new InvalidDataException("Empty answer.");
        if (true.Equals(Get(release, "draft")) || true.Equals(Get(release, "prerelease"))) return null;
        string tag = Get(release, "tag_name") as string ?? "";
        if (!Regex.IsMatch(tag, @"\A[vV][0-9]{1,5}(\.[0-9]{1,5}){1,2}\z")) throw new InvalidDataException("Invalid version tag.");
        var latest = Normalize(new Version(tag.Substring(1)));
        if (latest <= Normalize(new Version(installed))) return null;

        foreach (object entry in Get(release, "assets") as IEnumerable ?? new object[0])
        {
            var asset = entry as Dictionary<string, object>;
            if (asset == null || !Installer.Equals(Get(asset, "name"))) continue;
            string url = Get(asset, "browser_download_url") as string, digest = Get(asset, "digest") as string ?? "";
            long size;
            if (url != Downloads + tag + "/" + Installer) throw new InvalidDataException("The installer is not from the official release.");
            if (!"uploaded".Equals(Get(asset, "state"))) throw new InvalidDataException("The installer is still being published.");
            if (!Int64.TryParse(Convert.ToString(Get(asset, "size")), out size) || size <= 0) throw new InvalidDataException("Invalid installer size.");
            if (!Regex.IsMatch(digest, @"\Asha256:[0-9a-fA-F]{64}\z")) throw new InvalidDataException("The installer cannot be verified.");
            return new Update { Version = latest, Url = url, Size = size, Digest = digest };
        }
        throw new InvalidDataException("The release has no installer.");
    }

    private static object Get(Dictionary<string, object> values, string key)
    {
        object value;
        return values.TryGetValue(key, out value) ? value : null;
    }

    private static void Validate(string path, long size, string digest)
    {
        using (var file = File.OpenRead(path))
        using (var sha = SHA256.Create())
        {
            if (file.Length != size) throw new InvalidDataException("The download is incomplete.");
            string actual = "sha256:" + BitConverter.ToString(sha.ComputeHash(file)).Replace("-", "");
            if (!String.Equals(actual, digest, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("The download does not match the published installer.");
        }
    }
}
