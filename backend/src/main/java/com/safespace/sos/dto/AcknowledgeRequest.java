package com.safespace.sos.dto;

public class AcknowledgeRequest {
    private String officerName;
    private String dispatchNotes;

    public AcknowledgeRequest() {}

    public AcknowledgeRequest(String officerName, String dispatchNotes) {
        this.officerName = officerName;
        this.dispatchNotes = dispatchNotes;
    }

    public String getOfficerName() { return officerName; }
    public void setOfficerName(String officerName) { this.officerName = officerName; }

    public String getDispatchNotes() { return dispatchNotes; }
    public void setDispatchNotes(String dispatchNotes) { this.dispatchNotes = dispatchNotes; }
}
