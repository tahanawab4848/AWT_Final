import { test, expect } from "@playwright/test";
test("student signs in, books a room and sees it in the dashboard", async ({page})=>{
 await page.goto("/dashboard");
 await expect(page).toHaveURL(/\/login/);
 await page.getByLabel("Username").fill("student1"); await page.getByLabel("Password",{exact:true}).fill("pass1234");
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByRole("heading",{name:"My bookings"})).toBeVisible();
 await page.getByLabel("Study room").selectOption({index:1});
 // Use a fresh future date to avoid collisions across repeated runs.
 const future=new Date(Date.now()+(10+Math.floor(Math.random()*1000))*86400000).toISOString().slice(0,10);
 await page.getByLabel("Date",{exact:true}).fill(future);
 await page.getByLabel("Start time").fill("10:00");
 await page.getByLabel("End time").fill("11:00");
 await page.getByRole("button",{name:"Create booking"}).click();
 await expect(page.getByText("Booking created. Check My bookings for approval.")).toBeVisible();
 await expect(page.locator(".booking-item").filter({hasText:"SR-101"}).first()).toBeVisible();
});
