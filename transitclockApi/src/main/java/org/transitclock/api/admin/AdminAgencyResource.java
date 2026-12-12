package org.transitclock.api.admin;

import javax.ws.rs.GET;
import javax.ws.rs.Path;
import javax.ws.rs.Produces;
import javax.ws.rs.core.MediaType;
import javax.ws.rs.core.Response;
import org.json.JSONArray;
import org.json.JSONObject;
import org.transitclock.db.webstructs.WebAgency;

@Path("/admin/agencies")
public class AdminAgencyResource {
	@GET
	@Produces(MediaType.APPLICATION_JSON)
	public Response list() {
		JSONArray agencies = new JSONArray();
		for (WebAgency agency : WebAgency.getCachedOrderedListOfWebAgencies()) {
			agencies.put(new JSONObject()
					.put("agencyId", agency.getAgencyId())
					.put("name", agency.getAgencyName())
					.put("active", agency.isActive()));
		}
		return Response.ok(agencies.toString()).build();
	}
}
