using System.Security.Claims;
using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave16FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    private static QuestionsController CreateController(AppDbContext db, string? email = null)
    {
        var controller = new QuestionsController(db);
        var identity = email != null
            ? new ClaimsIdentity(new[]
            {
                new Claim(ClaimTypes.NameIdentifier, "staff-1"),
                new Claim(ClaimTypes.Email, email)
            }, "TestAuth")
            : new ClaimsIdentity();

        controller.ControllerContext = new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
        return controller;
    }

    [Fact]
    public async Task AskQuestion_ValidatesInputsAndPartExistence()
    {
        await using var db = CreateDb(nameof(AskQuestion_ValidatesInputsAndPartExistence));
        var part = new Part { Name = "Pad", Sku = "BRK-Q1", CategoryId = 1 };
        db.Parts.Add(part);
        await db.SaveChangesAsync();

        var controller = CreateController(db);

        Assert.IsType<BadRequestObjectResult>(await controller.AskQuestion(part.Id,
            new QuestionsController.CreatePartQuestionDto { AuthorName = "", Question = "Valid?" }, CancellationToken.None));

        Assert.IsType<BadRequestObjectResult>(await controller.AskQuestion(part.Id,
            new QuestionsController.CreatePartQuestionDto { AuthorName = "Alex", Question = new string('x', 601) }, CancellationToken.None));

        Assert.IsType<NotFoundObjectResult>(await controller.AskQuestion(999,
            new QuestionsController.CreatePartQuestionDto { AuthorName = "Alex", Question = "Fits?" }, CancellationToken.None));

        var created = Assert.IsType<ObjectResult>(await controller.AskQuestion(part.Id,
            new QuestionsController.CreatePartQuestionDto { AuthorName = " Alex ", Question = " Fits 2018 BMW? " }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status201Created, created.StatusCode);

        var row = await db.PartQuestions.SingleAsync();
        Assert.Equal("Alex", row.AuthorName);
        Assert.Equal("Fits 2018 BMW?", row.Question);
        Assert.Null(row.AnsweredAt);
    }

    [Fact]
    public async Task AdminQuestions_OrdersUnansweredFirst_AndAnswerSetsMetadata()
    {
        await using var db = CreateDb(nameof(AdminQuestions_OrdersUnansweredFirst_AndAnswerSetsMetadata));
        var part = new Part { Name = "Filter", Sku = "FLT-Q1", CategoryId = 1 };
        db.Parts.Add(part);
        await db.SaveChangesAsync();

        var now = DateTime.UtcNow;
        var answered = new PartQuestion
        {
            PartId = part.Id,
            AuthorName = "A",
            Question = "Already answered",
            Answer = "Yes",
            AnsweredBy = "old@demo.shop",
            CreatedAt = now.AddMinutes(-1),
            AnsweredAt = now
        };
        var unanswered = new PartQuestion
        {
            PartId = part.Id,
            AuthorName = "B",
            Question = "Needs answer",
            CreatedAt = now.AddHours(-5)
        };
        db.PartQuestions.AddRange(answered, unanswered);
        await db.SaveChangesAsync();

        var staffCtrl = CreateController(db, "sales@demo.shop");

        var listRes = Assert.IsType<OkObjectResult>(await staffCtrl.GetAdminQuestions(CancellationToken.None));
        var unansweredCount = (int)listRes.Value!.GetType().GetProperty("unansweredCount")!.GetValue(listRes.Value)!;
        var items = ((System.Collections.IEnumerable)listRes.Value!.GetType().GetProperty("items")!.GetValue(listRes.Value)!).Cast<object>().ToList();

        Assert.Equal(1, unansweredCount);
        Assert.Equal("Needs answer", items[0].GetType().GetProperty("question")!.GetValue(items[0]));
        Assert.Equal("Already answered", items[1].GetType().GetProperty("question")!.GetValue(items[1]));

        // Answer validation + success
        Assert.IsType<BadRequestObjectResult>(await staffCtrl.AnswerQuestion(unanswered.Id,
            new QuestionsController.AnswerPartQuestionDto { Answer = "   " }, CancellationToken.None));

        Assert.IsType<OkObjectResult>(await staffCtrl.AnswerQuestion(unanswered.Id,
            new QuestionsController.AnswerPartQuestionDto { Answer = "Direct OEM fit." }, CancellationToken.None));

        var updated = await db.PartQuestions.SingleAsync(q => q.Id == unanswered.Id);
        Assert.Equal("Direct OEM fit.", updated.Answer);
        Assert.Equal("sales@demo.shop", updated.AnsweredBy);
        Assert.NotNull(updated.AnsweredAt);

        Assert.IsType<NoContentResult>(await staffCtrl.DeleteQuestion(answered.Id, CancellationToken.None));
        Assert.Equal(1, await db.PartQuestions.CountAsync());
    }
}
