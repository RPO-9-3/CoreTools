using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var file = Path.Combine(AppContext.BaseDirectory, "catalog.json");
var catalog = JsonSerializer.Deserialize<Dictionary<string, Part[]>>(
    File.ReadAllText(file), JsonSerializerOptions.Web)!;

app.MapGet("/favicon.ico", () => Results.NoContent());
app.MapGet("/health", () => new { service = "checker", status = "ok" });
app.MapPost("/check", (Dictionary<string,int> ids) => Check(ids, false));
app.MapPost("/options", (Dictionary<string,int> ids) => Check(ids, true));
app.Run("http://127.0.0.1:8766");

IResult Check(Dictionary<string,int> ids, bool options)
{
    // Сборки до добавления охлаждения используют собственный кулер.
    ids.TryAdd("cooler", 0);
    ids.TryAdd("case", 0);
    var parts = new Dictionary<string, Part>();
    bool extra = ids.TryGetValue("drive2", out int second);
    if (ids.Count != catalog.Count + (extra ? 1 : 0) ||
        (extra && (second < 0 || second >= catalog["ssd"].Length)))
        return Results.BadRequest(new { error = "Некорректная сборка" });

    foreach (var (key, items) in catalog)
    {
        if (!ids.TryGetValue(key, out int index) || index < 0 || index >= items.Length)
            return Results.BadRequest(new { error = "Некорректная сборка" });
        parts[key] = items[index];
    }

    if (extra) parts["drive2"] = catalog["ssd"][second];
    if (!options) return Results.Ok(Evaluate(parts));

    // Проверяем замену одной детали при остальных неизменных.
    var allowed = new Dictionary<string, int[]>();
    foreach (var key in parts.Keys.ToArray())
    {
        var items = catalog[key == "drive2" ? "ssd" : key];
        var original = parts[key];
        var indices = new List<int>();
        for (int i = 0; i < items.Length; i++)
        {
            parts[key] = items[i];
            if (Evaluate(parts).Errors.Count == 0) indices.Add(i);
        }
        parts[key] = original;
        allowed[key] = indices.ToArray();
    }
    return Results.Ok(allowed);
}

static Estimate Evaluate(Dictionary<string, Part> parts)
{
    bool extra = parts.ContainsKey("drive2");
    var cpu = parts["cpu"];
    var board = parts["board"];
    var errors = new List<string>();
    if (cpu.Socket != board.Socket)
        errors.Add($"Для процессора нужна плата {cpu.Socket}");
    if (board.Ram != parts["ram"].Ram)
        errors.Add($"Для платы нужна память {board.Ram}");

    var cooler = parts["cooler"];
    if (cooler.Capacity > 0 && cooler.Capacity < cpu.W)
        errors.Add($"Охлаждение рассчитано на {cooler.Capacity} Вт. Для процессора выберите от {cpu.W} Вт.");

    var fit = CheckCase(parts["case"], board, parts["gpu"], cooler, errors);

    int requiredM2 = parts.Values.Count(p => p.Bus == "M.2");
    if (requiredM2 > board.M2)
        errors.Add(board.M2 == 0
            ? "На плате нет слота M.2. Выберите SATA SSD, HDD или другую плату."
            : $"На плате только {board.M2} слот M.2, выбрано дисков M.2: {requiredM2}. Замените один диск на SATA.");

    // Резерв на остальные компоненты, затем запас 25% и округление вверх.
    int load = cpu.W + parts["gpu"].W + cooler.W + 80;
    if (extra) load += parts["drive2"].Type == "HDD" ? 10 : 5;
    int minimum = (int)Math.Ceiling(load * 1.25 / 50) * 50;
    if (parts["psu"].Power < minimum)
        errors.Add($"Выберите блок питания от {minimum} Вт");

    int total = parts.Values.Sum(part => part.Price);
    return new Estimate(total, load, minimum, errors, fit);
}

static CaseFit? CheckCase(Part box, Part board, Part gpu, Part cooler, List<string> errors)
{
    if (box.Formats is null) return null; // Собственный корпус без известных размеров.
    if (!box.Formats.Contains(board.Format))
        errors.Add($"Плата {board.Format} не подходит. Корпус поддерживает {string.Join(", ", box.Formats)} из каталога.");
    if (cooler.Height > box.MaxHeight)
        errors.Add($"Высота кулера {cooler.Height} мм, в корпусе доступно {box.MaxHeight} мм.");

    int limit = box.MaxGpu;
    string? mount = null;
    if (cooler.Radiator > 0)
    {
        // Верхнее крепление сохраняет весь запас длины видеокарты.
        if (box.Top?.Contains(cooler.Radiator) == true) mount = "сверху";
        else if (box.Front?.Contains(cooler.Radiator) == true)
        {
            mount = "спереди";
            limit = box.FrontGpu;
        }
        else errors.Add($"В корпусе нет крепления для СЖО {cooler.Radiator} мм.");
    }
    if (gpu.Length > limit)
    {
        var reason = mount == "спереди" ? " с передней СЖО" : "";
        errors.Add($"Длина видеокарты {gpu.Length} мм, предел{reason} — {limit} мм.");
    }
    return new CaseFit(limit, mount);
}

record CaseFit(int GpuLimit, string? Mount);
record Estimate(int Total, int Load, int Minimum, List<string> Errors,
    [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] CaseFit? Fit);
record Part(int Price, string? Socket, string? Ram, int W, int Power, string? Type, int M2, string? Bus, int Capacity,
    string? Format, string[]? Formats, double Length, int Height, int Radiator,
    int MaxGpu, int MaxHeight, int[]? Top, int[]? Front, int FrontGpu);








