'use strict';
// Exercise the currently visible Insights settings route before inspecting the
// retained advanced reports. This does not bypass the application navigation.
exports.openInsightsReports=async page=>{
 await page.locator('#ilv1-app summary[aria-label="Insights settings and tools"]').click();
 await page.locator('#ilv1-app [data-ilv-reports]').click();
};
