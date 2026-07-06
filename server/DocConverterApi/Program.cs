using System.Diagnostics;
using ImageMagick;
using Microsoft.AspNetCore.Http.Features;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();

// PORT: Railway (and most PaaS) injects $PORT at runtime. Fall back to 5206
// for local dev so nothing changes for the existing workflow.
var port = Environment.GetEnvironmentVariable("PORT") ?? "5206";
builder.WebHost.UseUrls($"http://+:{port}");

const string ClientCorsPolicy = "ClientCors";
builder.Services.AddCors(options =>
{
    options.AddPolicy(ClientCorsPolicy, policy =>
    {
        // ALLOWED_ORIGINS: comma-separated list injected as a Railway env var,
        // e.g. "https://myapp.up.railway.app,https://myapp.com".
        // Falls back to localhost for local dev.
        var originsEnv = Environment.GetEnvironmentVariable("ALLOWED_ORIGINS");
        var allowedOrigins = originsEnv?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            ?? builder.Configuration.GetSection("AllowedOrigins").Get<string[]>()
            ?? new[] { "http://localhost:5173", "http://localhost:5174" };

        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 100 * 1024 * 1024; // 100MB
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors(ClientCorsPolicy);

// Serve the Vite-built frontend from wwwroot (present when running from the
// single Docker image; absent in local dev where Vite runs on its own port).
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));

app.MapPost("/api/convert/document", DocumentConversion.ConvertAsync)
    .DisableAntiforgery();

app.MapPost("/api/convert/image", ImageConversion.ConvertAsync)
    .DisableAntiforgery();

app.MapPost("/api/convert/audio-video", AudioVideoConversion.ConvertAsync)
    .DisableAntiforgery();

// SPA fallback: any non-API, non-static route returns index.html so that
// React Router can handle client-side navigation after a hard refresh.
app.MapFallbackToFile("index.html");

app.Run();

static class DocumentConversion
{
    // Formats LibreOffice can convert between via `--convert-to`.
    private static readonly HashSet<string> SupportedFormats = new(StringComparer.OrdinalIgnoreCase)
    {
        "pdf", "docx", "doc", "odt", "html", "txt", "rtf",
    };

    public static async Task<IResult> ConvertAsync(HttpRequest request)
    {
        if (!request.HasFormContentType)
        {
            return Results.BadRequest(new { error = "Expected multipart/form-data" });
        }

        var form = await request.ReadFormAsync();
        var file = form.Files.GetFile("file");
        var targetFormat = form["targetFormat"].ToString().Trim().ToLowerInvariant();

        if (file is null || file.Length == 0)
        {
            return Results.BadRequest(new { error = "No file uploaded" });
        }

        if (string.IsNullOrEmpty(targetFormat) || !SupportedFormats.Contains(targetFormat))
        {
            return Results.BadRequest(new { error = $"Unsupported target format: {targetFormat}" });
        }

        var sourceExt = Path.GetExtension(file.FileName);
        if (string.IsNullOrEmpty(sourceExt))
        {
            return Results.BadRequest(new { error = "Uploaded file has no extension" });
        }

        var sourceFormat = sourceExt.TrimStart('.').ToLowerInvariant();
        var workDir = Path.Combine(Path.GetTempPath(), $"docconvert-{Guid.NewGuid():N}");
        Directory.CreateDirectory(workDir);

        try
        {
            var inputPath = Path.Combine(workDir, "input." + sourceFormat);
            await using (var stream = File.Create(inputPath))
            {
                await file.CopyToAsync(stream);
            }

            // Headless LibreOffice's export-filter registry is inconsistent for
            // some source/target pairs even though the formats are each
            // individually supported:
            //  - A PDF source is type-detected as a Draw/graphics document, which
            //    only has a working export filter to HTML (not DOCX/ODT/TXT/RTF).
            //  - The HTML import filter has no direct export filter to DOCX/DOC.
            // Both are fixed by hopping through an intermediate format that *does*
            // have a registered export filter on one side and import filter on the
            // other (HTML, then ODT, which are both native/fully-supported Writer
            // formats).
            var hops = BuildConversionChain(sourceFormat, targetFormat);

            var currentPath = inputPath;
            foreach (var hopFormat in hops)
            {
                var (success, stderr) = await RunSofficeConvertAsync(currentPath, hopFormat, workDir);
                if (!success)
                {
                    return Results.Problem($"Conversion failed: {stderr}", statusCode: 500);
                }

                var hopOutputPath = Path.Combine(workDir, $"{Path.GetFileNameWithoutExtension(currentPath)}.{hopFormat}");
                if (!File.Exists(hopOutputPath))
                {
                    return Results.Problem("Conversion did not produce an output file", statusCode: 500);
                }

                currentPath = hopOutputPath;
            }

            var bytes = await File.ReadAllBytesAsync(currentPath);
            var contentType = GetContentType(targetFormat);
            var downloadName = Path.GetFileNameWithoutExtension(file.FileName) + "." + targetFormat;

            return Results.File(bytes, contentType, downloadName);
        }
        finally
        {
            try
            {
                Directory.Delete(workDir, recursive: true);
            }
            catch
            {
                // Best-effort cleanup - a leftover temp dir isn't fatal.
            }
        }
    }

    // Returns the sequence of `--convert-to` target formats to run in order,
    // e.g. ["html", "odt", "docx"] for a PDF source converting to DOCX.
    private static List<string> BuildConversionChain(string sourceFormat, string targetFormat)
    {
        var chain = new List<string>();
        var current = sourceFormat;

        if (current == "pdf" && targetFormat != "pdf")
        {
            chain.Add("html");
            current = "html";
        }

        // HTML's export filter only reliably covers PDF/TXT/ODT directly -
        // DOCX/DOC/RTF need to hop through ODT first.
        if (current == "html" && targetFormat != "pdf" && targetFormat != "txt" && targetFormat != "odt")
        {
            chain.Add("odt");
            current = "odt";
        }

        if (current != targetFormat)
        {
            chain.Add(targetFormat);
        }

        return chain;
    }

    private static async Task<(bool Success, string Stderr)> RunSofficeConvertAsync(
        string inputPath, string targetFormat, string workDir)
    {
        var sofficeBinary = Environment.GetEnvironmentVariable("SOFFICE_PATH") ?? "soffice";

        var startInfo = new ProcessStartInfo
        {
            FileName = sofficeBinary,
            ArgumentList =
            {
                "--headless",
                "--norestore",
                "--convert-to", targetFormat,
                "--outdir", workDir,
                inputPath,
            },
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };

        // LibreOffice uses a user profile dir; isolate it per-conversion so
        // concurrent requests don't collide on the same profile lock.
        var profileDir = Path.Combine(workDir, "profile");
        startInfo.ArgumentList.Insert(0, $"-env:UserInstallation=file://{profileDir.Replace('\\', '/')}");

        using var process = new Process { StartInfo = startInfo };
        process.Start();

        var stderrTask = process.StandardError.ReadToEndAsync();
        var stdoutTask = process.StandardOutput.ReadToEndAsync();

        var completed = process.WaitForExit(60_000);
        if (!completed)
        {
            try { process.Kill(entireProcessTree: true); } catch { /* ignore */ }
            return (false, "LibreOffice conversion timed out after 60s");
        }

        var stderr = await stderrTask;
        await stdoutTask;

        return (process.ExitCode == 0, stderr);
    }

    private static string GetContentType(string format) => format switch
    {
        "pdf" => "application/pdf",
        "docx" => "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "doc" => "application/msword",
        "odt" => "application/vnd.oasis.opendocument.text",
        "html" => "text/html",
        "txt" => "text/plain",
        "rtf" => "application/rtf",
        _ => "application/octet-stream",
    };
}

// Image conversion via ImageMagick (Magick.NET) - far more robust than
// browser <canvas>/Image decoding against malformed/unusual source files
// (odd color profiles, 16-bit channels, weird PNG chunks, etc.), and the
// only practical way to encode formats canvas can't (ICO, PSD) without
// hand-rolled binary writers.
static class ImageConversion
{
    private static readonly HashSet<string> SupportedFormats = new(StringComparer.OrdinalIgnoreCase)
    {
        "jpg", "jpeg", "png", "webp", "gif", "bmp", "ico", "psd", "tiff",
    };

    public static async Task<IResult> ConvertAsync(HttpRequest request)
    {
        if (!request.HasFormContentType)
        {
            return Results.BadRequest(new { error = "Expected multipart/form-data" });
        }

        var form = await request.ReadFormAsync();
        var file = form.Files.GetFile("file");
        var targetFormat = form["targetFormat"].ToString().Trim().ToLowerInvariant();
        var qualityRaw = form["quality"].ToString();

        if (file is null || file.Length == 0)
        {
            return Results.BadRequest(new { error = "No file uploaded" });
        }

        if (string.IsNullOrEmpty(targetFormat) || !SupportedFormats.Contains(targetFormat))
        {
            return Results.BadRequest(new { error = $"Unsupported target format: {targetFormat}" });
        }

        try
        {
            // ImageMagick's magic-byte format auto-detection isn't reliable for
            // every format when reading from a stream (e.g. ICO) - give it an
            // explicit hint from the upload's file extension.
            var sourceExt = Path.GetExtension(file.FileName).TrimStart('.').ToLowerInvariant();
            var readSettings = new MagickReadSettings();
            if (SupportedFormats.Contains(sourceExt))
            {
                readSettings.Format = MapMagickFormat(sourceExt);
            }

            using var image = new MagickImage();
            await using (var inputStream = file.OpenReadStream())
            {
                image.Read(inputStream, readSettings);
            }

            // Formats with no alpha channel need transparency flattened onto a
            // background first, otherwise it renders as black.
            if ((targetFormat is "jpg" or "jpeg" or "bmp") && image.HasAlpha)
            {
                image.BackgroundColor = MagickColors.White;
                image.Alpha(AlphaOption.Remove);
            }

            if (targetFormat is "jpg" or "jpeg" && int.TryParse(qualityRaw, out var quality))
            {
                image.Quality = (uint)Math.Clamp(quality, 1, 100);
            }

            image.Format = MapMagickFormat(targetFormat);

            using var output = new MemoryStream();
            await image.WriteAsync(output);

            var contentType = GetContentType(targetFormat);
            var downloadName = Path.GetFileNameWithoutExtension(file.FileName) + "." + targetFormat;

            return Results.File(output.ToArray(), contentType, downloadName);
        }
        catch (Exception ex)
        {
            return Results.Problem($"Image conversion failed: {ex.Message}", statusCode: 500);
        }
    }

    private static MagickFormat MapMagickFormat(string format) => format switch
    {
        "jpg" or "jpeg" => MagickFormat.Jpg,
        "png" => MagickFormat.Png,
        "webp" => MagickFormat.WebP,
        "gif" => MagickFormat.Gif,
        "bmp" => MagickFormat.Bmp,
        "ico" => MagickFormat.Ico,
        "psd" => MagickFormat.Psd,
        "tiff" => MagickFormat.Tiff,
        _ => throw new ArgumentException($"Unsupported format: {format}"),
    };

    private static string GetContentType(string format) => format switch
    {
        "jpg" or "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "ico" => "image/x-icon",
        "psd" => "image/vnd.adobe.photoshop",
        "tiff" => "image/tiff",
        _ => "application/octet-stream",
    };
}

// Audio/video transcoding via a native ffmpeg binary - in-browser ffmpeg.wasm
// can't reliably handle real-world codecs/containers at usable speed, so
// this shells out the same way DocumentConversion shells out to soffice.
static class AudioVideoConversion
{
    private static readonly HashSet<string> SupportedFormats = new(StringComparer.OrdinalIgnoreCase)
    {
        "mp3", "wav", "aac", "ogg", "flac", "opus", "m4a", "wma",
        "mp4", "mov", "avi", "mkv", "webm", "flv",
    };

    // ffmpeg infers container/codec from the output extension via `-f`/the
    // output filename, except for a few formats where the obvious extension
    // doesn't match the muxer/codec ffmpeg expects.
    private static readonly Dictionary<string, string> CodecArgs = new(StringComparer.OrdinalIgnoreCase)
    {
        ["mp3"] = "-vn -acodec libmp3lame",
        ["wav"] = "-vn -acodec pcm_s16le",
        ["aac"] = "-vn -acodec aac",
        ["ogg"] = "-vn -acodec libvorbis",
        ["flac"] = "-vn -acodec flac",
        ["opus"] = "-vn -acodec libopus",
        ["m4a"] = "-vn -acodec aac",
        ["wma"] = "-vn -acodec wmav2",
        ["mp4"] = "-c:v libx264 -c:a aac",
        ["mov"] = "-c:v libx264 -c:a aac",
        ["avi"] = "-c:v mpeg4 -c:a libmp3lame",
        ["mkv"] = "-c:v libx264 -c:a aac",
        ["webm"] = "-c:v libvpx-vp9 -c:a libopus",
        ["flv"] = "-c:v flv -c:a libmp3lame",
    };

    private static readonly HashSet<string> AudioOnlyFormats = new(StringComparer.OrdinalIgnoreCase)
    {
        "mp3", "wav", "aac", "ogg", "flac", "opus", "m4a", "wma",
    };

    public static async Task<IResult> ConvertAsync(HttpRequest request)
    {
        if (!request.HasFormContentType)
        {
            return Results.BadRequest(new { error = "Expected multipart/form-data" });
        }

        var form = await request.ReadFormAsync();
        var file = form.Files.GetFile("file");
        var targetFormat = form["targetFormat"].ToString().Trim().ToLowerInvariant();

        if (file is null || file.Length == 0)
        {
            return Results.BadRequest(new { error = "No file uploaded" });
        }

        if (string.IsNullOrEmpty(targetFormat) || !SupportedFormats.Contains(targetFormat))
        {
            return Results.BadRequest(new { error = $"Unsupported target format: {targetFormat}" });
        }

        var sourceExt = Path.GetExtension(file.FileName).TrimStart('.').ToLowerInvariant();
        if (string.IsNullOrEmpty(sourceExt))
        {
            return Results.BadRequest(new { error = "Uploaded file has no extension" });
        }

        // A video source has no audio track to keep when the target is
        // audio-only, but converting an audio-only source to a video
        // container makes no sense either - reject it instead of letting
        // ffmpeg fail with a confusing codec error.
        var sourceIsAudioOnly = AudioOnlyFormats.Contains(sourceExt);
        var targetIsAudioOnly = AudioOnlyFormats.Contains(targetFormat);
        if (sourceIsAudioOnly && !targetIsAudioOnly)
        {
            return Results.BadRequest(new { error = "Cannot convert an audio file to a video format" });
        }

        var workDir = Path.Combine(Path.GetTempPath(), $"avconvert-{Guid.NewGuid():N}");
        Directory.CreateDirectory(workDir);

        try
        {
            var inputPath = Path.Combine(workDir, "input." + sourceExt);
            await using (var stream = File.Create(inputPath))
            {
                await file.CopyToAsync(stream);
            }

            var outputPath = Path.Combine(workDir, "output." + targetFormat);
            var (success, stderr) = await RunFfmpegConvertAsync(inputPath, outputPath, targetFormat);
            if (!success)
            {
                return Results.Problem($"Conversion failed: {ExtractFfmpegErrorSummary(stderr)}", statusCode: 500);
            }

            if (!File.Exists(outputPath))
            {
                return Results.Problem("Conversion did not produce an output file", statusCode: 500);
            }

            var bytes = await File.ReadAllBytesAsync(outputPath);
            var contentType = GetContentType(targetFormat);
            var downloadName = Path.GetFileNameWithoutExtension(file.FileName) + "." + targetFormat;

            return Results.File(bytes, contentType, downloadName);
        }
        finally
        {
            try
            {
                Directory.Delete(workDir, recursive: true);
            }
            catch
            {
                // Best-effort cleanup - a leftover temp dir isn't fatal.
            }
        }
    }

    private static async Task<(bool Success, string Stderr)> RunFfmpegConvertAsync(
        string inputPath, string outputPath, string targetFormat)
    {
        var ffmpegBinary = Environment.GetEnvironmentVariable("FFMPEG_PATH") ?? "ffmpeg";
        var codecArgs = CodecArgs.GetValueOrDefault(targetFormat, "");

        var startInfo = new ProcessStartInfo
        {
            FileName = ffmpegBinary,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
        };

        startInfo.ArgumentList.Add("-y");
        startInfo.ArgumentList.Add("-i");
        startInfo.ArgumentList.Add(inputPath);
        foreach (var arg in codecArgs.Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            startInfo.ArgumentList.Add(arg);
        }
        startInfo.ArgumentList.Add(outputPath);

        using var process = new Process { StartInfo = startInfo };
        process.Start();

        var stderrTask = process.StandardError.ReadToEndAsync();
        var stdoutTask = process.StandardOutput.ReadToEndAsync();

        // Transcoding can run far longer than a document/image conversion
        // for large media files.
        var completed = process.WaitForExit(300_000);
        if (!completed)
        {
            try { process.Kill(entireProcessTree: true); } catch { /* ignore */ }
            return (false, "ffmpeg conversion timed out after 300s");
        }

        var stderr = await stderrTask;
        await stdoutTask;

        return (process.ExitCode == 0, stderr);
    }

    // ffmpeg's stderr is a verbose build/codec/progress log even on failure -
    // the actual cause is almost always one of the last few lines (an
    // "Unknown encoder"/"Invalid data"/etc. message right before it exits).
    // Surfacing the full multi-KB log to the client is noise, not signal.
    private static string ExtractFfmpegErrorSummary(string stderr)
    {
        var lines = stderr.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var tail = lines.Length > 5 ? lines[^5..] : lines;
        return tail.Length > 0 ? string.Join(" | ", tail) : "ffmpeg failed with no output";
    }

    private static string GetContentType(string format) => format switch
    {
        "mp3" => "audio/mpeg",
        "wav" => "audio/wav",
        "aac" => "audio/aac",
        "ogg" => "audio/ogg",
        "flac" => "audio/flac",
        "opus" => "audio/opus",
        "m4a" => "audio/mp4",
        "wma" => "audio/x-ms-wma",
        "mp4" => "video/mp4",
        "mov" => "video/quicktime",
        "avi" => "video/x-msvideo",
        "mkv" => "video/x-matroska",
        "webm" => "video/webm",
        "flv" => "video/x-flv",
        _ => "application/octet-stream",
    };
}
