({
    // Last modified: 2026-05-06T10:49:27Z
	toastMsg : function (type, title, msg) {
        var toastEvent = $A.get("e.force:showToast");
        toastEvent.setParams({
            "title": title,
            "type": type,
            "message": msg
        });
        toastEvent.fire();
    },

    // Translate a raw platform access error into a friendly message.
    mapLeadAccessError : function (msg) {
        if (msg && /INSUFFICIENT_ACCESS_OR_READONLY|insufficient access/i.test(msg)) {
            return "You don't have edit access to this lead. Please contact your administrator.";
        }
        return msg;
    },

    // Apex call to create the Follow-up record added new comment 
    createFollowUp : function(component, followUpRecord,myRecordId, callback) {
        //alert('createFollowUp');
        var action = component.get("c.createFollowUpApex");
        action.setParams({
            followUpRecord: JSON.stringify(followUpRecord),
            SiteVisitId: '',
            LeadId:myRecordId
        });
        
        action.setCallback(this, function(response) {
            var state = response.getState();
            //alert(state);
            if(state === "SUCCESS") {
                callback({ success: true });
            } else {
                callback({ success: false });
            }
        });
        $A.enqueueAction(action);
    },
    
    createSiteVisit: function(component, siteVisitRecord,myRecordId, callback) {
        //alert('createSiteVisit');
        var action = component.get("c.createSiteVisitApex");
        action.setParams({
            siteVisitRecord: JSON.stringify(siteVisitRecord)
        });
        
        action.setCallback(this, function(response) {
            var state = response.getState();
            //alert(state);
            if(state === "SUCCESS") {
                callback({ success: true });
            } else {
                callback({ success: false });
            }
        });
        $A.enqueueAction(action);
    },
    
    checkExistingFollowup: function(component, leadId, callback) {
        var action = component.get("c.getFollowUpDetails");
        action.setParams({ leadId: leadId });
        
        action.setCallback(this, function(response) {
            var state = response.getState();
            if (state === "SUCCESS") {
                var rows = response.getReturnValue();
                callback({ exists: rows && rows.length > 0 });
            } else {
                callback({ exists: false }); // Fail open if server call fails
            }
        });
        $A.enqueueAction(action);
    },
    
    // Lead journey order (2026-12-01). Statuses with the same number are interchangeable
    // (RNR <-> Follow Up). Unqualified / Closed Lost are exits: they can be chosen from any
    // status and are not part of the order.
    STATUS_ORDER: {
        'New Enquiry': 1,
        'Pre Sales RNR': 2,
        'Pre Sales Follow Up': 2,
        'Pre Sales Prospect': 3,
        'New Sales Enquiry': 4,
        'Sales RNR': 5,
        'Sales Follow up': 5,
        'Sales Prospect': 6,
        'Site Visit Scheduled': 7,
        'Site Visit Completed': 8,
        'Cost Sheet Preparation': 9,
        'Booked': 10
    },

    // Returns an error message when moving from -> to goes backward in the journey, else null.
    backwardMoveMessage: function(fromStatus, toStatus) {
        if (!fromStatus || !toStatus || fromStatus === toStatus) return null;
        var fromRank = this.STATUS_ORDER[fromStatus];
        var toRank = this.STATUS_ORDER[toStatus];
        if (fromRank === undefined || toRank === undefined) return null; // exits / unknown values
        // A revisit after a completed site visit is a normal step, not a backward move.
        if (fromStatus === 'Site Visit Completed' && toStatus === 'Site Visit Scheduled') return null;
        if (toRank < fromRank) {
            return 'The lead is already at "' + fromStatus + '". It cannot be moved back to "' + toStatus + '".';
        }
        return null;
    },

    navigateToRecord: function(recordId) {
        var navEvt = $A.get("e.force:navigateToSObject");
        navEvt.setParams({
            "recordId": recordId,
            "slideDevName": "detail"
        });
        navEvt.fire();
        $A.get("e.force:refreshView").fire();
    },
    
    fetchInitData: function(component, event, helper) {
        var action = component.get("c.fetchInitData");
        action.setParams({ recordId: component.get("v.recordId") });
        
        action.setCallback(this, function(response) {
            var state = response.getState();
            if (state === "SUCCESS") {
                var result = response.getReturnValue();
                
                // Lead Details
                var lead = result.leadRecord;
                component.set("v.status", lead.Lead_Status__c);
                component.set("v.originalStatus", lead.Lead_Status__c);
                component.set("v.recordTypeName", lead.RecordType.Name);
                //Added By Pattu
                component.set("v.leadProject", lead.Allocated_Project__c);

                // Picklists (Subject is a free-text input, nothing to load)
                component.set("v.UnqualifiedReasonList", result.unqualifiedReasonList);
                component.set("v.ProjectList", result.projectList);
                component.set("v.closedLostReasonList", result.closedLostReasonList);
                component.set("v.VisitTypeList", result.visitTypeList);

                // Defer SVStatus so the <option> elements rendered by the
                // aura:iteration above exist before the select binds its value.
                window.setTimeout($A.getCallback(function() {
                    component.set("v.SVStatus", lead.Lead_Status__c);
                }), 0);

            } else {
                helper.toastMsg("Error", "Failed to fetch initialization data", "error");
            }
        });
        $A.enqueueAction(action);
    },
    
    //added by karthik 14-11-25
    checkExistingSV: function(component, leadId, projectName, callback) {
        var action = component.get("c.hasScheduledSV");
        action.setParams({
            leadId: leadId,
            projectName: projectName
        });
        
        action.setCallback(this, function(response) {
            var state = response.getState();
            if (state === "SUCCESS") {
                callback(response.getReturnValue()); // true/false
            } else {
                callback(false); // Safe fallback
            }
        });
        
        $A.enqueueAction(action);
    }


})