from notifypy import Notify
def notifyMeStatus(title,status=False):
    notification = Notify()
    notification.application_name = "Selenium Code Interrupted"
    notification.title = title
    notification.message = "Status : "+ str(status)
    notification.send()
def notifyMeError(title,message):
    notification = Notify()
    notification.application_name = "Selenium Code Error "
    notification.title = title
    notification.message = message
    notification.send()
